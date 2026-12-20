from typing import Annotated
from datetime import date
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.checkout.docs.commerce_docs import RESPONSES
from app.db.session import get_db_session
from app.modules.orders.models.commerce import Order
from app.modules.identity.models.profile import Profile
from app.schemas.envelope import ApiSuccess
from app.modules.orders.schemas.acceptance import AcceptanceStatus
from app.modules.payments.schemas.refunds import RefundStatus
from app.modules.fulfilment.schemas.procurement import Stage
from app.modules.orders.schemas.orders import AdminOrderData, AdminOrderPage, OrderStatus
from app.modules.identity.services.identity import admin_permissions, ensure_permission, require_permission
from app.modules.orders.services.orders import read_order
from app.modules.payments.services.reconciliation import reconcile
from app.modules.orders.services.commerce_common import now
from app.modules.fulfilment.schemas.operations import FulfilmentStatus
from app.modules.orders.services.admin_order_filters import CheckoutType, OrderSort, order_query, order_sort

router = APIRouter(prefix="/admin", tags=["admin orders and payments"], responses={key: value for key, value in RESPONSES.items() if key not in (400, 413)})
Session = Annotated[AsyncSession, Depends(get_db_session)]
Granted = Annotated[frozenset[str], Depends(admin_permissions)]


def Allowed(*permissions: str):
    return Annotated[Profile, Depends(require_permission(*permissions))]


@router.get("/orders", response_model=ApiSuccess[AdminOrderPage], operation_id="listAdminOrders",
            summary="Inspect and filter orders", description="Admin/super_admin with verified identity; existing cookie or bearer authentication. No body. "
            "All supplied filters combine with AND before counting and pagination. q is literal case-insensitive reference, recipient-name or email search; "
            "percent/underscore are not wildcards. status includes effective expiry. Delivery filters include paid orders only. "
            "date_from/date_to are inclusive creation dates in Africa/Lagos, converted to UTC boundaries; reversed or unsupported ranges return 422 field errors. "
            "Defaults: newest first, page=1, page_size=24 (maximum 100). Amount sorting uses authoritative stored NGN totals, with creation-date/ID tie-breakers; "
            "date sorting uses ID ties. Includes account and guest records without linking them by email. Existing customer_id filtering is preserved. "
            "Response includes immutable snapshots, contact, fulfilment actor history and payment audit; never public. "
            "Read access retains existing expired-order normalization and hold release. Optional acceptance_status filters the independent merchant decision before pagination. New orders await acceptance after verified payment. No payment or fulfilment mutation.",
            responses={422: {**RESPONSES[422], "content": {"application/json": {"examples": {
                "date_range": {"value": {"success": False, "status": 422, "error": {
                    "code": "INVALID_DATE_RANGE", "message": "The end date must be on or after the start date.",
                    "fieldErrors": {"query.date_to": ["Choose the start date or a later date."]}}}},
                "invalid_filter": {"value": {"success": False, "status": 422, "error": {
                    "code": "VALIDATION_ERROR", "message": "The request contains invalid fields.",
                    "fieldErrors": {"query.sort": ["Input should be 'newest', 'oldest', 'total_asc' or 'total_desc'"]}}}},
            }}}}})
async def listing(session: Session, admin: Allowed("orders.view", "customers.view_order_history"), granted: Granted,
                  page: int = Query(1, ge=1),
                  page_size: int = Query(24, ge=1, le=100), status: OrderStatus | None = None,
                  customer_id: str | None = Query(None, min_length=1, max_length=255, description="Opaque identity ID; filters one customer's orders."),
                  q: str | None = Query(None, max_length=200, description="Literal reference, recipient or email search."),
                  fulfilment_status: FulfilmentStatus | None = Query(None, description="Paid-order delivery state only."),
                  acceptance_status: AcceptanceStatus | None = Query(None, description="Merchant decision, independent of payment; combine pending with status=paid for the acceptance queue."),
                  refund_status: RefundStatus | None = Query(None, description="Refund queue before pagination. Use manual for unsupported transfers, review for uncertain outcomes."),
                  procurement_status: Stage | None = Query(None, description="Supplier progress before pagination. Use on_hold for inspection discrepancies."),
                  checkout_type: CheckoutType | None = Query(None, description="Guest or signed-in ownership."),
                  date_from: date | None = Query(None, description="Inclusive Lagos creation date (YYYY-MM-DD)."),
                  date_to: date | None = Query(None, description="Inclusive Lagos creation date (YYYY-MM-DD)."),
                  sort: OrderSort = Query("newest", description="Stable server sorting; totals are numeric NGN.")):
    # customers.view_order_history only covers one customer's orders; the full order list needs orders.view.
    ensure_permission(granted, "orders.view", *(("customers.view_order_history",) if customer_id else ()))
    query = order_query(now(), status=status, customer_id=customer_id, q=q, fulfilment_status=fulfilment_status,
                        checkout_type=checkout_type, date_from=date_from, date_to=date_to, acceptance_status=acceptance_status)
    if procurement_status:
        query = query.where(Order.procurement_status == procurement_status)
    if refund_status:
        query = query.where(Order.refund_status == refund_status)
    total = await session.scalar(select(func.count()).select_from(query.subquery()))
    identifiers = list((await session.scalars(query.with_only_columns(Order.id).order_by(
        *order_sort(sort)).offset((page - 1) * page_size).limit(page_size))).all())
    items = [await read_order(session, identifier, admin=True) for identifier in identifiers]
    return ApiSuccess(status=200, message="Orders loaded.", data=AdminOrderPage(items=items, total=total, page=page, page_size=page_size))


@router.get("/orders/{identifier}", response_model=ApiSuccess[AdminOrderData], operation_id="getAdminOrder",
            summary="Read an order and payment audit", description="Admin/super_admin only; cookie or bearer authentication. No body. UUID identifier; 404 for a missing order. Immutable purchase snapshots plus nullable current variant or fallback catalog image_url/image_alt per item (not purchase-time images). Saved NGN monetary strings, contact, ordered payment attempts, fulfilment actor history and audit entries. Reads retain existing expiry normalization/hold release. Payment success cannot be set by editing status.")
async def detail(identifier: UUID, session: Session, admin: Allowed("orders.view")):
    return ApiSuccess(status=200, message="Order details loaded.", data=await read_order(session, str(identifier), admin=True))


@router.post("/payment-attempts/{identifier}/reconcile", response_model=ApiSuccess[AdminOrderData], operation_id="reconcileBachsPayment",
             summary="Reconcile payment against Bachs", description="Admin/super_admin only; cookie or bearer authentication. Cookie writes require a trusted Origin and X-CSRF-Token, attached automatically by useApiRequest. UUID payment-attempt identifier. No body and no caller-supplied status. Explicit provider read, never session creation or arbitrary mark-paid. Fetches the known sandbox session using server credentials; checks reference, gross NGN amount and confirmed charge. Returns the updated full order. Records actor and handles expiry/late payments idempotently. New confirmations notify customers and staff, with optional email including guests. Missing attempts return 404 PAYMENT_NOT_FOUND; no known session returns 409 PAYMENT_OUTCOME_UNKNOWN. Provider-reference conflicts return 409 PROVIDER_REFERENCE_MISMATCH. Provider/configuration failures return safe 503 errors. Unknown initiation requires recovery using its original idempotency key first.")
async def reconciliation(identifier: UUID, session: Session, admin: Allowed("orders.reconcile_payments")):
    return ApiSuccess(status=200, message="Payment status checked.", data=await reconcile(session, str(identifier), admin.id))
