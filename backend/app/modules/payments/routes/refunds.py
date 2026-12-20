from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Body, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.checkout.docs.commerce_docs import RESPONSES
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_permission
from app.modules.payments.schemas.refunds import RefundData, RefundLookup, RefundRequest
from app.modules.payments.services import refunds
from app.schemas.envelope import ApiSuccess

router = APIRouter(prefix="/admin/refunds", tags=["order resolution"])
Session = Annotated[AsyncSession, Depends(get_db_session)]
Manager = Annotated[Profile, Depends(require_permission("orders.manage_refunds"))]

ACCESS = ("Verified administrator or super administrator. Bearer or backend session. Cookie writes require trusted "
          "Origin and X-CSRF-Token. UUID order ID. Amounts are full NGN totals including delivery. UTC timestamps. "
          "Writes can queue optional processing and confirmation email including guests, and alert staff to unresolved refunds. Only declined orders have cases. The original payment stays paid. Manual and review cases remain open. ")
MESSAGES = {
    "requested": "Refund requested.",
    "submitting": "Refund submission is awaiting verification.",
    "processing": "Bachs is processing the refund.",
    "confirmed": "Bachs has sent the full refund.",
    "manual": "This transfer requires independent repayment verification.",
    "review": "Refund needs review. Check with Bachs before taking further action.",
    "failed": "Bachs reported a failed refund. Review it before retrying.",
}
EXAMPLE = {"order_id": "00000000-0000-4000-8000-000000000001", "amount": "125000.00", "currency": "NGN",
           "status": "processing", "attempt_id": "00000000-0000-4000-8000-000000000002",
           "provider_id": "rfnd_example", "updated_at": "2026-12-18T12:00:00Z"}
DOCUMENTATION = {key: RESPONSES[key] for key in (401, 403, 500)}
DOCUMENTATION[200] = {"description": "Current case state. Only confirmed clears refund_required.",
    "content": {"application/json": {"example": {"success": True, "status": 200,
        "message": MESSAGES["processing"], "data": EXAMPLE}}}}
for status, code, message in (
    (404, "ORDER_NOT_FOUND", "Order was not found."),
    (409, "REFUND_NOT_REQUIRED", "This order has no declined-order refund case."),
    (422, "VALIDATION_ERROR", "The request contains invalid fields."),
    (503, "REFUND_PROVIDER_UNAVAILABLE", "Bachs could not verify the refund operation. Check its status before retrying."),
):
    error = {"code": code, "message": message}
    if status == 422:
        error["fieldErrors"] = {"body.amount": ["Extra inputs are not permitted"]}
    DOCUMENTATION[status] = {**RESPONSES[status], "description": message, "content": {
        "application/json": {"example": {"success": False, "status": status, "error": error}}}}


def response(data):
    return ApiSuccess(status=200, data=data, message=MESSAGES[data.status])


@router.get("/{identifier}", operation_id="getOrderRefund", response_model=ApiSuccess[RefundData],
            responses=DOCUMENTATION, summary="Inspect a declined order refund",
            description=ACCESS + "No body or provider calls. Returns the latest attempt, if any.")
async def read(identifier: UUID, session: Session, admin: Manager):
    order, row = await refunds.locked(session, str(identifier))
    return response(refunds.result(order, row))


@router.post("/{identifier}", operation_id="submitOrderRefund", response_model=ApiSuccess[RefundData],
             responses=DOCUMENTATION, summary="Request the full sandbox refund",
             description=ACCESS + "Send JSON {}. Checks a single matching verified charge and provider eligibility. "
             "NGN bank transfers enter manual follow-up. Only eligible NGN cards proceed. No caller amount. "
             "Order locking and a durable attempt UUID prevent duplicate submissions. Replays return current status. "
             "To retry a verified failure send retry_of with its attempt UUID. Unknown outcomes need reconciliation. "
             "A payment mismatch, invalid retry or ineligible order returns 409. Records administrator audit.")
async def submit(identifier: UUID, session: Session, admin: Manager,
                 body: Annotated[RefundRequest, Body(examples=[{}])]):
    return response(await refunds.start(session, str(identifier), body.retry_of, admin.id))


@router.post("/{identifier}/reconcile", operation_id="reconcileOrderRefund", response_model=ApiSuccess[RefundData],
             responses=DOCUMENTATION, summary="Verify a refund with Bachs",
             description=ACCESS + "Send JSON {} for a saved ID or provider_id to recover a missing response. "
             "Only retrieves a refund. Validates reference, charge, ID, status, currency and amounts. "
             "Missing attempts or conflicting IDs return 409. Records changes and notifies account holders once on confirmation.")
async def reconcile(identifier: UUID, session: Session, admin: Manager,
                    body: Annotated[RefundLookup, Body(examples=[{"provider_id": "rfnd_example"}])]):
    return response(await refunds.reconcile(session, str(identifier), body.provider_id, admin.id))
