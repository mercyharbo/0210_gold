from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.catalog.docs.catalog_docs import ERRORS
from app.db.session import get_db_session
from app.modules.reporting.schemas.admin_overview import AdminOverview, OverviewPeriod
from app.schemas.envelope import ApiSuccess
from app.modules.reporting.services.admin_overview import read_overview
from app.modules.identity.services.identity import require_permission

MESSAGE = "Store overview loaded."
EXAMPLE = {
    "success": True, "status": 200, "message": MESSAGE,
    "data": {
        "period": "7d", "start_date": "2026-11-27", "end_date": "2026-12-03",
        "timezone": "Africa/Lagos", "generated_at": "2026-12-03T09:00:00Z",
        "currency": "NGN", "payment_environment": "sandbox",
        "metrics": {"accepted_sales": "0.00", "accepted_orders": 0, "payment_received": "0.00", "paid_orders": 0,
                    "average_order_value": "0.00", "orders_placed": 0},
        "trend": [{"date": f"2026-11-{day}", "payment_received": "0.00", "paid_orders": 0}
                  for day in range(27, 31)] + [
                      {"date": f"2026-12-0{day}", "payment_received": "0.00", "paid_orders": 0}
                      for day in range(1, 4)],
        "top_products": [], "recent_orders": [],
        "attention": {"pending_decisions": 2, "awaiting_preparation": 1, "payment_reviews": 0,
                      "ready_to_dispatch": 3, "inspection_holds": 1, "refund_follow_up": 1,
                      "available_units": 18, "out_of_stock_products": 2, "low_stock_products": 1},
    },
}
router = APIRouter(tags=["admin overview"], dependencies=[Depends(require_permission("dashboard.view"))])


@router.get("/admin/overview", response_model=ApiSuccess[AdminOverview], operation_id="getAdminOverview",
            summary="Read the store overview", responses={
                **{code: ERRORS[code] for code in (401, 403, 422, 503)},
                422: {**ERRORS[422], "content": {"application/json": {"example": {
                    "success": False, "status": 422, "error": {"code": "VALIDATION_ERROR",
                        "message": "The request contains invalid fields.",
                        "fieldErrors": {"query.period": ["Input should be '7d', '30d' or '90d'"]}},
                }}}},
                200: {"content": {"application/json": {"example": EXAMPLE}}},
            }, description="Verified admin with dashboard.view or super_admin. Cookie session or bearer authentication. "
            "No body. period is 7d, 30d (default), or 90d including today in Africa/Lagos; today is partial. "
            "First verified payment_received audit per currently paid NGN order defines receipt date and amount, "
            "including delivery. Paid counts and AOV use gross receipts before refunds. Accepted sales and top products "
            "exclude undecided and declined orders and include legacy orders without a decision. Orders placed/recent orders use "
            "creation date. AOV rounds half-up to 2 decimals; empty metrics are zero. Top five products rank by "
            "quantity then item amount; recent five orders are newest first. Attention counts are current, "
            "independent of period. Low stock means one to five owned units after live holds. Empty products are separate. No provider calls, "
            "database writes, financial reconciliation, visitor tracking or profit calculations. Sandbox only. "
            "Amounts are decimal strings in NGN; timestamps are UTC. Responses must not be cached publicly.")
async def overview(response: Response, period: OverviewPeriod = Query("30d", description="Inclusive reporting days."),
                   session: AsyncSession = Depends(get_db_session)):
    response.headers["Cache-Control"] = "private, no-store"
    return ApiSuccess(status=200, message=MESSAGE, data=await read_overview(session, period))
