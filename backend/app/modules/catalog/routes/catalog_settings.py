from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.catalog.docs.catalog_docs import ERRORS
from app.db.session import get_db_session
from app.modules.catalog.models.catalog import GoldRate, StoreSettings
from app.modules.catalog.schemas.catalog_settings import RateBody, RateData, SettingsBody
from app.schemas.envelope import ApiSuccess
from app.modules.identity.services.identity import require_permission
from app.modules.identity.models.profile import Profile
from app.modules.pricing.services.rate_writes import replace_manual_rates

router = APIRouter(tags=["catalog settings"], responses=ERRORS)


@router.get("/catalog/settings", response_model=ApiSuccess[SettingsBody], operation_id="getStorefrontSettings",
            summary="Read safe store configuration", description="Public. Contains store contact information and NGN shipping/currency display configuration only. No secrets or payment/security controls.")
async def settings(session: AsyncSession = Depends(get_db_session)):
    row = await session.get(StoreSettings, 1)
    return ApiSuccess(status=200, data=SettingsBody.model_validate(row.values if row else {}))


@router.put("/admin/settings", response_model=ApiSuccess[SettingsBody], operation_id="replaceStoreSettings",
            dependencies=[Depends(require_permission("settings.update"))],
            summary="Replace store configuration",
            description="Requires administrator. Full JSON replacement. Amounts are NGN; FX rates are NGN per unit of foreign currency. Does not configure payments, notifications, sessions or MFA.")
async def update_settings(body: SettingsBody, session: AsyncSession = Depends(get_db_session)):
    row = await session.get(StoreSettings, 1)
    if not row:
        row = StoreSettings(id=1)
        session.add(row)
    row.values = body.model_dump(mode="json")
    await session.commit()
    return ApiSuccess(status=200, message="Settings saved.", data=body)


@router.get("/admin/gold-rates", response_model=ApiSuccess[list[RateData]], operation_id="getGoldRates",
            dependencies=[Depends(require_permission("gold_rates.view"))],
            summary="Read private configured gold rates", description="Requires gold_rates.view. NGN per gram of each enabled purity. Expired rates remain visible for editing. Includes revision, supplier/selling basis and private provenance. No provider sync or public supplier rates. Use current revision for individual rate writes.")
async def gold_rates(session: AsyncSession = Depends(get_db_session)):
    rows = (await session.scalars(select(GoldRate).order_by(GoldRate.karat))).all()
    return ApiSuccess(status=200, message="Gold rates loaded.", data=[RateData.model_validate(row, from_attributes=True) for row in rows])


@router.put("/admin/gold-rates", response_model=ApiSuccess[list[RateData]], operation_id="replaceGoldRates",
            summary="Set manual gold rates",
            description="Requires gold_rates.update. Returns 409 GOLD_RATE_CHANGED if any market rates remain. Override them individually first. Compatibility full replacement with positive NGN per gram for enabled purities. Every set/removal is versioned. Retains existing supplier/selling basis, records Manual bulk update with unknown observation time. This endpoint has no optimistic revision precondition; prefer individual writes for stale-edit protection. Omitted rates become unavailable unless active products require them (409 ACTIVE_PRODUCT_RATE_CONFLICT). Disabled purity returns 422 GOLD_PURITY_DISABLED. No external service is called.")
async def update_rates(body: RateBody, session: AsyncSession = Depends(get_db_session),
                       actor: Profile = Depends(require_permission("gold_rates.update"))):
    await replace_manual_rates(session, body, actor.id)
    response = await gold_rates(session)
    response.message = "Gold rates saved."
    return response
