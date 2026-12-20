from fastapi import APIRouter, Body, Depends

from app.modules.identity.services.identity import require_permission
from app.modules.pricing.docs.gold import responses
from app.modules.pricing.schemas.estimate import CostEstimateBody, CostEstimateData
from app.modules.pricing.services.estimate import estimate_costs
from app.schemas.envelope import ApiSuccess

router = APIRouter(tags=["gold pricing"])
EXAMPLE = {"supplier_cost": "500000", "procurement_transport": "20000", "packaging": "5000",
           "customer_delivery": "10000", "contingency": "15000", "payment_fee_percent": "2",
           "target_contribution_percent": "15"}


@router.post("/admin/gold-pricing/estimate", response_model=ApiSuccess[CostEstimateData], operation_id="estimateGoldOrderCosts",
             dependencies=[Depends(require_permission("gold_rates.update"))],
             summary="Privately estimate a selling total from supplied order costs", description=
             "Admin only; cookie mutation-style requests require CSRF even though nothing is persisted. All inputs are "
             "hypothetical NGN costs; no supplier/FX/payment-provider rate is fetched. Target contribution is a share "
             "of the final selling total after supplied order costs and estimated payment fees, before unspecified "
             "overheads/taxes. It is not guaranteed net profit or a recommended margin. Formula: "
             "(order costs + fixed fee)/(1 - fee percentage - target contribution percentage), rounded up to whole NGN. "
             "Percentages must total less than 100 (422). Does not activate retail additions, update products, lock a "
             "quote, reserve stock or charge money. Example costs and 15% target are illustrative only.",
             responses=responses("Cost estimate calculated. Review actual costs before setting prices.",
                                  estimate_costs(CostEstimateBody.model_validate(EXAMPLE)).model_dump(mode="json")))
async def estimate(body: CostEstimateBody = Body(openapi_examples={"illustration": {"value": EXAMPLE}})):
    return ApiSuccess(status=200, message="Cost estimate calculated. Review actual costs before setting prices.",
                      data=estimate_costs(body))
