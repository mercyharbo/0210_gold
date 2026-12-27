from typing import Annotated

from fastapi import APIRouter, Body, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.catalog.schemas.catalog_settings import RateData
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_permission
from app.modules.pricing.docs.gold import ADMIN, SUPPLIER_BODY, HISTORY, RATE_BODY, RATE_DATA, responses
from app.modules.pricing.models.gold import GoldPurity, GoldRateVersion
from app.modules.pricing.schemas.gold import Karat, ManualRateBody, PurityBody, PurityData, RateHistoryPage, RateVersionData
from app.modules.pricing.services.purities import set_purity
from app.modules.pricing.services.rate_writes import set_manual_rate
from app.schemas.envelope import ApiSuccess

router = APIRouter(tags=["gold pricing"])
Session = Annotated[AsyncSession, Depends(get_db_session)]


@router.get("/catalog/gold-purities", response_model=ApiSuccess[list[PurityData]], operation_id="listPublicGoldPurities",
            summary="List explicitly enabled gold purities", description="Public; returns active configured labels only, numerically sorted. "
            "This is not a supplier availability or authenticity claim. It exposes no rate or source label.",
            responses=responses("Gold purities loaded.", [{"karat": "18k", "is_active": True}], errors=(503,)))
async def public_purities(session: Session):
    rows = (await session.scalars(select(GoldPurity).where(GoldPurity.is_active.is_(True)))).all()
    return ApiSuccess(status=200, message="Gold purities loaded.", data=sorted(
        [{"karat": row.karat, "is_active": row.is_active} for row in rows], key=lambda row: int(row["karat"][:-1])))


@router.get("/admin/gold-purities", response_model=ApiSuccess[list[PurityData]], operation_id="listAdminGoldPurities",
            dependencies=[Depends(require_permission("gold_rates.view"))],
            summary="List configured gold purities", description=ADMIN + "Includes inactive purities, at most 24, numerically sorted.",
            responses=responses("Gold purities loaded.", [{"karat": "14k", "is_active": False}]))
async def purities(session: Session):
    rows = (await session.scalars(select(GoldPurity))).all()
    return ApiSuccess(status=200, message="Gold purities loaded.", data=sorted(
        [{"karat": row.karat, "is_active": row.is_active} for row in rows], key=lambda row: int(row["karat"][:-1])))


@router.put("/admin/gold-purities/{karat}", response_model=ApiSuccess[PurityData], operation_id="configureGoldPurity",
            dependencies=[Depends(require_permission("gold_rates.update"))],
            summary="Explicitly enable or disable a gold purity", description=ADMIN +
            "Path label 1k..24k. JSON is_active defaults false. Creates configuration if missing. Disabling a purity used "
            "by an active gold product returns 409 PURITY_IN_USE. Configuring a label does not certify a product or set a rate.",
            responses=responses("Gold purity saved.", {"karat": "14k", "is_active": True},
                conflict=("PURITY_IN_USE", "Unpublish or update active products before disabling this purity.")))
async def purity(karat: Karat, body: PurityBody, session: Session):
    return ApiSuccess(status=200, message="Gold purity saved.", data=await set_purity(session, karat, body))


@router.put("/admin/gold-rates/{karat}", response_model=ApiSuccess[RateData], operation_id="setVersionedGoldRate",
            summary="Save a versioned manual gold rate", description=ADMIN +
            "Required update permission. JSON includes positive rate, basis, private source_label, observed_at with timezone, "
            "and expected_revision. Use the current revision for this karat and basis, or null for a new slot. "
            "Writes affect only this slot, clear its market expiry and append an immutable actor/time history event. "
            "Supplier costs never change selling prices. Selling rates include all charges and margin.",
            responses=responses("Gold rate saved.", RATE_DATA,
                conflict=("GOLD_RATE_CHANGED", "Gold rates changed. Reload them before saving.")))
async def rate(karat: Karat, body: Annotated[ManualRateBody, Body(openapi_examples={"newSellingRate": {"value": RATE_BODY}, "supplierCost": {"value": SUPPLIER_BODY}})],
               session: Session, actor: Profile = Depends(require_permission("gold_rates.update"))):
    row = await set_manual_rate(session, karat, body, actor.id)
    return ApiSuccess(status=200, message="Gold rate saved.", data=RateData.model_validate(row, from_attributes=True))


@router.get("/admin/gold-rate-history", response_model=ApiSuccess[RateHistoryPage], operation_id="listGoldRateHistory",
            dependencies=[Depends(require_permission("gold_rates.view"))],
            summary="Read private gold-rate history", description=ADMIN +
            "Optional karat filter. Page starts at 1; page_size 1..100, default 24. Newest recorded_at then ID first. "
            "Removed rates have action=removed and rate=null. Migration imports have unknown actor/observation time. "
            "There are no history update/delete endpoints.",
            responses=responses("Gold rate history loaded.", {"items": [HISTORY], "total": 1, "page": 1, "page_size": 24}))
async def history(session: Session, karat: Karat | None = None,
                  page: int = Query(1, ge=1), page_size: int = Query(24, ge=1, le=100)):
    query = select(GoldRateVersion)
    if karat:
        query = query.where(GoldRateVersion.karat == karat)
    total = await session.scalar(select(func.count()).select_from(query.subquery()))
    rows = (await session.scalars(query.order_by(GoldRateVersion.recorded_at.desc(), GoldRateVersion.id.desc())
                                 .offset((page - 1) * page_size).limit(page_size))).all()
    return ApiSuccess(status=200, message="Gold rate history loaded.", data={
        "items": [RateVersionData.model_validate(row, from_attributes=True) for row in rows],
        "total": total, "page": page, "page_size": page_size})
