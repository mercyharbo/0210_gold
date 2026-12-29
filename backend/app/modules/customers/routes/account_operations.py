from uuid import UUID
from fastapi import APIRouter, Query
from sqlalchemy import select
from app.modules.customers.docs.account_docs import Allowed, Customer, Session, ERRORS, PRIVATE, ADMIN, PageNumber, PageSize, ACCOUNT_MESSAGES, CUSTOMER_NOT_FOUND
from app.modules.orders.models.commerce import Order
from app.modules.customers.schemas.customer_directory import Buyer, CustomerMetrics, CustomerSort, Direction
from app.modules.customers.services.customer_directory import customer_metrics, customer_page
from app.modules.customers.docs.account_docs import DIRECTORY_ERRORS, DIRECTORY_VALIDATION
from app.modules.customers.schemas.account import CustomerData, Page
from app.schemas.envelope import ApiSuccess
from app.modules.fulfilment.schemas.operations import BulkTransition, TransitionBody
from app.modules.orders.schemas.orders import AdminOrderData, OrderData, OrderStatus
from app.modules.customers.services.account import customer_summary, page_rows
from app.modules.fulfilment.services.fulfilment import transition
from app.modules.orders.services.orders import read_order
from app.modules.orders.docs.fulfilment import CONFLICT as FULFILMENT_CONFLICT

router = APIRouter(tags=["customer and fulfilment operations"])


@router.get("/orders", response_model=ApiSuccess[Page[OrderData]], operation_id="listOwnedOrderHistory",
    responses=ERRORS, summary="Read your order history", description=PRIVATE +
        "Account orders only; guest purchases are not attached by matching email. Newest first with ID tie-breaker. "
        "Optional payment/order status filter, including effective expiry. Includes immutable snapshots, NGN monetary "
        "strings and fulfilment history; never another customer's orders or administrator audit. Reads release expired "
        "unpaid holds. Empty results return items=[] and total=0. One-based pagination, page_size at most 100.")
async def orders(session: Session, customer: Customer, page: PageNumber = 1, page_size: PageSize = 24, status: OrderStatus | None = None):
    from sqlalchemy import case
    from app.modules.orders.services.commerce_common import now
    query = select(Order).where(Order.customer_id == customer.id)
    if status:
        effective = case(((Order.status == "awaiting_payment") & (Order.expires_at <= now()), "expired"), else_=Order.status)
        query = query.where(effective == status)
    rows, meta = await page_rows(session, query.order_by(Order.created_at.desc(), Order.id), page, page_size)
    return ApiSuccess(status=200, data={**meta, "items": [await read_order(session, row.id, customer.id) for row in rows]},
        message=ACCOUNT_MESSAGES["listOwnedOrderHistory"])


DIRECTORY = (ADMIN + "Requires customers.view or super admin. Session cookie or bearer authentication. "
             "Read only. Purchases are paid account orders accepted by the store or exempt from acceptance. "
             "Pending decisions, declined orders and guest checkouts do not count as purchases. ")


@router.get("/admin/customer-metrics", response_model=ApiSuccess[CustomerMetrics],
            operation_id="getAdminCustomerMetrics", responses=DIRECTORY_ERRORS,
            summary="Read customer directory metrics",
            description=DIRECTORY + "Read-only counts across all customer profiles regardless of search or pagination. "
            "New means joined within 30 rolling days (UTC). Paying customers have at least one purchase, "
            "repeat buyers have at least two. Empty counts are zero.")
async def metrics(session: Session, admin: Allowed("customers.view")):
    return ApiSuccess(status=200, data=await customer_metrics(session),
                      message=ACCOUNT_MESSAGES["getAdminCustomerMetrics"])


@router.get("/admin/customers", response_model=ApiSuccess[Page[CustomerData]], operation_id="listAdminCustomers",
            responses={**DIRECTORY_ERRORS, 422: DIRECTORY_VALIDATION},
            summary="Search customer profiles and order summaries",
            description=DIRECTORY + "Customer profiles. Filters combine before pagination. Total is the "
            "matching count. Order count includes all account orders. Paid counts and totals include only "
            "currently paid account orders, including pending and declined decisions. Both monetary totals "
            "include delivery and use two-decimal NGN strings. Guests excluded. "
            "Example query ?buyer=repeat&sort=purchase_total&direction=desc&page=1&page_size=24.")
async def customers(
    session: Session, admin: Allowed("customers.view"), page: PageNumber = 1, page_size: PageSize = 24,
    q: str | None = Query(None, max_length=200, description="Literal case-insensitive name, email or phone match."),
    buyer: Buyer = Query("all", description="Purchases: unpaid 0, paying 1+, once 1, repeat 2+."),
    sort: CustomerSort = Query("joined", description="Sort by join date, case-insensitive name, or order summary."),
    direction: Direction = Query("desc", description="Primary sort direction. Ties use ascending profile ID."),
):
    data = await customer_page(session, page, page_size, q, buyer, sort, direction)
    return ApiSuccess(status=200, data=data, message=ACCOUNT_MESSAGES["listAdminCustomers"])


@router.get("/admin/customers/{identifier}", response_model=ApiSuccess[CustomerData], operation_id="getAdminCustomer",
    responses={**ERRORS, 404: CUSTOMER_NOT_FOUND},
    summary="Read a customer profile and order summary", description=DIRECTORY + "Identity ID is an opaque string, not necessarily UUID. Missing and non-customer profiles return 404 CUSTOMER_NOT_FOUND. No body. Gross paid and accepted purchase totals include delivery in two-decimal NGN strings. Read paginated account-owned orders using GET /v1/admin/orders?customer_id={identifier}.")
async def customer_detail(identifier: str, session: Session, admin: Allowed("customers.view")):
    return ApiSuccess(status=200, data=await customer_summary(session, identifier), message="Customer loaded.")


@router.post("/admin/orders/{identifier}/fulfilment-transitions", response_model=ApiSuccess[AdminOrderData], operation_id="transitionOrderFulfilment",
    responses={**ERRORS, 409: FULFILMENT_CONFLICT}, summary="Advance fulfilment of a paid order", description=ADMIN + "Cookie writes require trusted Origin and X-CSRF-Token, supplied automatically by useApiRequest. UUID order identifier. New orders must be accepted first (409 ORDER_NOT_ACCEPTED); pre-migration not_required orders retain their existing workflow. JSON status moves unfulfilled → processing → shipped → delivered. Shipped requires carrier (1–100 characters) and tracking_reference (1–200); other transitions must omit them. Invalid fields return 422. Returns the full updated order. Repeated identical transitions return the existing order; skipped/backward steps (INVALID_FULFILMENT_TRANSITION), changed replay tracking (TRACKING_CONFLICT) or unpaid orders (ORDER_NOT_PAID) return 409. Missing orders return 404 ORDER_NOT_FOUND. No payment, refund or inventory mutation. Locks and validates before writing; stores actor/history and creates an account notification atomically. Optional email includes guests.")
async def fulfil(identifier: UUID, body: TransitionBody, session: Session, admin: Allowed("orders.manage_delivery")):
    return ApiSuccess(status=200, message="Order delivery status updated.", data=(await transition(session, [str(identifier)], body, admin.id))[0])


@router.post("/admin/orders/bulk-fulfilment-transitions", response_model=ApiSuccess[list[AdminOrderData]], operation_id="bulkTransitionOrderFulfilment",
    responses={**ERRORS, 409: FULFILMENT_CONFLICT}, summary="Advance up to 100 paid orders atomically", description=ADMIN + "JSON unique order_ids plus transition status/tracking. Validates every order before updates; one missing/invalid order fails the entire batch. New orders must be accepted first (409 ORDER_NOT_ACCEPTED); pre-migration not_required orders retain their workflow. Notifies account holders on changes. Optional email includes guests. No payment confirmation or restocking through this interface.")
async def bulk_fulfil(body: BulkTransition, session: Session, admin: Allowed("orders.manage_delivery")):
    return ApiSuccess(status=200, message=ACCOUNT_MESSAGES["bulkTransitionOrderFulfilment"],
                      data=await transition(session, [str(value) for value in body.order_ids], body, admin.id))
