from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.catalog.docs.catalog_docs import ERRORS
from app.db.session import get_db_session
from app.modules.catalog.models.catalog import GoldRate
from app.modules.catalog.schemas.catalog_settings import RateBody, RateData
from app.schemas.envelope import ApiSuccess
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_permission
from app.core.errors import AppError
from app.modules.pricing.docs.gold import RATE_DATA, SUPPLIER_DATA, responses
from app.schemas.envelope import ApiFailure

router = APIRouter(tags=["catalog settings"], responses=ERRORS)


@router.get("/admin/gold-rates", response_model=ApiSuccess[list[RateData]], operation_id="getGoldRates",
            summary="Read private configured gold rates",
            description="Requires gold_rates.view via verified session or bearer. Up to two rows per purity, keyed by "
            "(karat, basis). Includes inactive and expired rows. Only unexpired selling rates for enabled purities "
            "price purchases. Only super admins receive supplier rows or private source labels. Other admins see selling rows with a generic source. NGN per gram.",
            responses=responses("Gold rates loaded.", [SUPPLIER_DATA, RATE_DATA], errors=(401, 403, 503)))
async def gold_rates(session: AsyncSession = Depends(get_db_session),
                     actor: Profile = Depends(require_permission("gold_rates.view"))):
    owner = actor.role == "super_admin"
    query = select(GoldRate).order_by(GoldRate.karat, GoldRate.basis)
    if not owner:
        query = query.where(GoldRate.basis == "selling")
    data = [RateData.model_validate(row, from_attributes=True) for row in (await session.scalars(query)).all()]
    if not owner:
        for item in data:
            item.source_label = "Selling rate"
    return ApiSuccess(status=200, message="Gold rates loaded.", data=data)


RETIRED = "Bulk replacement is disabled. Save one purity and rate basis at a time."


@router.put("/admin/gold-rates", response_model=ApiFailure, status_code=409, deprecated=True,
            operation_id="replaceGoldRates", dependencies=[Depends(require_permission("gold_rates.update"))],
            summary="Retired bulk gold rate replacement",
            description="Requires gold_rates.update and trusted Origin and X-CSRF-Token for cookie writes. "
            "Valid legacy JSON returns 409 BULK_RATES_DISABLED without changes. Use PUT /admin/gold-rates/{karat}.",
            responses={409: {"model": ApiFailure, "description": RETIRED, "content": {"application/json": {"example": {
                "success": False, "status": 409, "error": {"code": "BULK_RATES_DISABLED", "message": RETIRED},
            }}}}})
async def update_rates(body: RateBody):
    raise AppError(code="BULK_RATES_DISABLED", message=RETIRED, status_code=409)
