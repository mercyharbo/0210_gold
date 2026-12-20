from fastapi import APIRouter, Depends
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.catalog.docs.catalog_docs import ERRORS
from app.db.session import get_db_session
from app.modules.catalog.models.catalog import GoldRate, StoreSettings
from app.modules.catalog.schemas.catalog_settings import RateBody, RateData, SettingsBody
from app.schemas.envelope import ApiSuccess
from app.modules.catalog.services.catalog import fail
from app.modules.identity.services.identity import require_permission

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
            summary="Read private supplier rates", description="Administrator only. Manually configured NGN per gram for 18k/22k/24k. Empty until configured; missing karats are unavailable. UTC update timestamps. No provider sync; raw supplier rates are not public.")
async def gold_rates(session: AsyncSession = Depends(get_db_session)):
    rows = (await session.scalars(select(GoldRate).order_by(GoldRate.karat))).all()
    return ApiSuccess(status=200, message="Supplier rates loaded.", data=[RateData(karat=row.karat, rate=row.rate, updated_at=row.updated_at) for row in rows])


@router.put("/admin/gold-rates", response_model=ApiSuccess[list[RateData]], operation_id="replaceGoldRates",
            dependencies=[Depends(require_permission("gold_rates.update"))],
            summary="Set manual gold rates",
            description="Requires administrator. Replace all configured rates, NGN per gram, positive decimals. Omitted unused karats become unavailable. Returns 409 if replacement removes required active-product rates or invalidates Starting from price variation. Correct or unpublish affected products first. No external pricing service is called.")
async def update_rates(body: RateBody, session: AsyncSession = Depends(get_db_session)):
    from app.modules.catalog.services.catalog_publication import validate_rate_replacement
    await validate_rate_replacement(session, body.rates)
    if any(rate <= 0 for rate in body.rates.values()):
        fail("INVALID_RATE", "Gold rates must be above zero.", field="rates")
    await session.execute(delete(GoldRate))
    session.add_all(GoldRate(karat=karat, rate=rate) for karat, rate in body.rates.items())
    await session.commit()
    response = await gold_rates(session)
    response.message = "Supplier rates saved."
    return response
