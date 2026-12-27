from typing import Annotated

from fastapi import APIRouter, Body, Depends
from sqlalchemy import select
from app.core.errors import AppError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db_session
from app.modules.catalog.schemas.catalog_settings import RateData
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_permission
from app.modules.pricing.docs.gold import ADMIN, SUPPLIER_BODY, HISTORY, RATE_BODY, RATE_DATA, responses
from app.modules.pricing.models.gold import GoldPurity
from app.modules.pricing.schemas.gold import Karat, ManualRateBody, PurityBody, PurityData, RateHistoryPage
from app.modules.pricing.services.history import HistoryFilters, read_history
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
            "Requires gold_rates.update. Supplier writes require super_admin (403 FORBIDDEN). JSON includes positive rate, basis, private source_label, observed_at with timezone, "
            "and expected_revision. Use the current revision for this karat and basis, or null for a new slot. "
            "Writes affect only this slot, clear its market expiry and append an immutable actor/time history event. "
            "Supplier costs never change selling prices. Selling rates include all charges and margin.",
            responses=responses("Gold rate saved.", RATE_DATA,
                conflict=("GOLD_RATE_CHANGED", "Gold rates changed. Reload them before saving.")))
async def rate(karat: Karat, body: Annotated[ManualRateBody, Body(openapi_examples={"newSellingRate": {"value": RATE_BODY}, "supplierCost": {"value": SUPPLIER_BODY}})],
               session: Session, actor: Profile = Depends(require_permission("gold_rates.update"))):
    if body.basis == "supplier" and actor.role != "super_admin":
        raise AppError(code="FORBIDDEN", status_code=403, message="Only a super admin can change supplier costs.")
    row = await set_manual_rate(session, karat, body, actor.id, actor_name=actor.name)
    return ApiSuccess(status=200, message="Gold rate saved.", data=RateData.model_validate(row, from_attributes=True))


@router.get("/admin/gold-rate-history", response_model=ApiSuccess[RateHistoryPage], operation_id="listGoldRateHistory",
            summary="Read private gold-rate history", description=ADMIN +
            "Requires gold_rates.view. Only super admins see supplier records, private sources and calculation inputs. "
            "Other admins see selling rates only and a generic market method. Private filters return 403. "
            "Filter by karat, basis, method, actor and inclusive Lagos dates. Inverted dates return 422 INVALID_HISTORY_DATES. "
            "Summary counts include all matches. Actor options cover all visible events. Newest recorded_at then ID first. "
            "Previous rate uses the previous event for that karat and basis before filtering. Removed rates are null. "
            "Change is signed NGN/g and percent rounded to two decimals. Missing snapshots remain null. Read only.",
            responses=responses("Gold rate history loaded.", HISTORY))
async def history(session: Session, filters: Annotated[HistoryFilters, Depends()],
                  actor: Profile = Depends(require_permission("gold_rates.view"))):
    data = await read_history(session, filters, actor.role == "super_admin")
    return ApiSuccess(status=200, message="Gold rate history loaded.", data=data)
