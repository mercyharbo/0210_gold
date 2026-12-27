from fastapi import APIRouter, Body, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.db.session import get_db_session
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_permission
from app.modules.pricing.docs.gold import responses
from app.modules.pricing.schemas.estimate import CostEstimateBody, CostEstimateData
from app.modules.pricing.services.estimate import estimate_costs
from app.modules.pricing.services.estimate_inputs import CHANGED, calculate_estimate
from app.schemas.envelope import ApiSuccess

router = APIRouter(tags=["gold pricing"])
MESSAGE = "Cost estimate calculated. Review actual costs before setting prices."
EXAMPLE = {"supplier_cost": "500000", "procurement_transport": "30000", "packaging": "5000",
           "contingency": "15000", "payment_fee_percent": "2", "target_contribution_percent": "10"}
EXAMPLES = {
    "selling": {"value": EXAMPLE},
    "profit": {"value": {**EXAMPLE, "mode": "profit", "selling_price": 575000}},
    "discount": {"value": {**EXAMPLE, "mode": "discount", "selling_price": 650000, "discount_percent": "5"}},
    "weighted": {"value": {"karat": "18k", "weight_grams": "2.125", "supplier_rate": "120000"}},
}
DOCUMENTATION = responses(MESSAGE, estimate_costs(CostEstimateBody(**EXAMPLE)).model_dump(mode="json"),
                          conflict=("GOLD_RATE_CHANGED", CHANGED))
DENIED = "Only a super admin can use the pricing calculator."
DOCUMENTATION[403] = {**DOCUMENTATION[403], "content": {"application/json": {"example": {
    "success": False, "status": 403, "error": {"code": "FORBIDDEN", "message": DENIED},
}}}}
MESSAGE_LIMIT = "The required selling total exceeds the calculator limit."
DOCUMENTATION[422] = {**DOCUMENTATION[422], "content": {"application/json": {"example": {
    "success": False, "status": 422, "error": {"code": "INVALID_ESTIMATE", "message": MESSAGE_LIMIT,
    "fieldErrors": {"target_contribution_percent": [MESSAGE_LIMIT]}},
}}}}


@router.post("/admin/gold-pricing/estimate", response_model=ApiSuccess[CostEstimateData],
             operation_id="estimateGoldOrderCosts", summary="Calculate a private order estimate",
             description="Super admin only (gold_rates.update). Cookie sessions require CSRF. No writes, external "
             "requests or checkout effects. Submit a supplier total or enabled alloy and grams with one manual "
             "NGN/g rate or reviewed supplier revision (409 if missing, changed or expired). Costs in NGN, up to "
             "two decimals. Exclude separately billed workmanship unless workmanship_included is false. Selling "
             "returns the minimum whole naira meeting the target share after costs and fees. Profit evaluates "
             "selling_price. Discount applies one fixed amount or percentage to selling_price, rounding the final "
             "price half up to whole NGN. Combined fixed and percentage fee rounded half up to kobo then capped. "
             "Fee percentage plus target must be below 100. Current comparison uses the unexpired selling rate "
             "without additional markup. 422 VALIDATION_ERROR, INVALID_ESTIMATE or GOLD_PURITY_DISABLED.",
             responses=DOCUMENTATION)
async def estimate(response: Response, body: CostEstimateBody = Body(openapi_examples=EXAMPLES),
                   actor: Profile = Depends(require_permission("gold_rates.update")),
                   session: AsyncSession = Depends(get_db_session)):
    if actor.role != "super_admin":
        raise AppError(status_code=403, code="FORBIDDEN", message=DENIED)
    response.headers["Cache-Control"] = "no-store"
    return ApiSuccess(status=200, message=MESSAGE, data=await calculate_estimate(session, body))
