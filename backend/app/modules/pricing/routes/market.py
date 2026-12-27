from typing import Annotated

from fastapi import APIRouter, Body, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.db.session import get_db_session
from app.modules.catalog.schemas.catalog_settings import RateData
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_admin, require_permission
from app.modules.pricing.docs.gold import RATE_DATA, responses
from app.modules.pricing.schemas.market import Approval, MarketReview
from app.modules.pricing.services.market import approve, review
from app.schemas.envelope import ApiSuccess

router = APIRouter(tags=["gold pricing"], dependencies=[Depends(require_permission("gold_rates.update"))])
Session = Annotated[AsyncSession, Depends(get_db_session)]
CHOICE = {"observation_id": "76d2d3cb-766b-4f8b-8e94-149bb9049d7a", "karat": "18k",
          "rate": "140000.00", "expected_revision": "c7aabbad-e9ad-460e-8f4f-bf83042dac16"}
EXPIRY = "2026-12-18T09:00:00Z"
REFERENCE = {"gold_at": RATE_DATA["observed_at"], "fx_at": "2026-12-17T00:00:00Z",
             "expires_at": EXPIRY, "choices": [CHOICE]}
SAVED = {**RATE_DATA, "expires_at": EXPIRY, "source_label": "Gold API / ExchangeRate-API " + CHOICE["observation_id"]}
UNAVAILABLE = ("MARKET_UNAVAILABLE", "No fresh gold reference is available.")
ACCESS = ("Verified super_admin with implicit gold_rates.update required. No external calls. "
          "Disabled, absent or expired reference returns 409 MARKET_UNAVAILABLE. "
          "Rates are NGN per alloy gram. Exchange rates by https://www.exchangerate-api.com. ")


async def owner(actor: Profile = Depends(require_admin)):
    if actor.role != "super_admin":
        raise AppError(code="FORBIDDEN", message="Only a super admin can review market rates.", status_code=403)
    return actor


Owner = Annotated[Profile, Depends(owner)]


@router.get("/admin/gold-market", response_model=ApiSuccess[MarketReview], operation_id="reviewGoldMarket",
            summary="Review the latest private gold references", description=ACCESS +
            "Returns source timestamps and up to 24 active purities in ascending order. Review costs before approving.",
            responses=responses("Gold references loaded.", REFERENCE, conflict=UNAVAILABLE))
async def references(session: Session, actor: Owner):
    return ApiSuccess(status=200, message="Gold references loaded.", data=await review(session))


@router.post("/admin/gold-market/approve", response_model=ApiSuccess[RateData], operation_id="approveGoldMarket",
             summary="Publish one reviewed selling rate", description=ACCESS +
             "Cookie requests require trusted Origin and X-CSRF-Token. Send one unchanged JSON choice. Replaces "
             "only the selling rate, preserves supplier cost, records history and expires at the earlier of gold +24h "
             "and FX +36h. Existing orders are unchanged. Replays, changed reference or revision return 409 "
             "GOLD_RATE_CHANGED. Active product conflicts return 409 ACTIVE_PRODUCT_RATE_CONFLICT. "
             "Disabled purity returns 422 GOLD_PURITY_DISABLED. A manual individual write clears expiry.",
             responses=responses("Gold selling rate approved.", SAVED,
                                 conflict=("GOLD_RATE_CHANGED", "Gold rates changed. Reload them before saving.")))
async def publish(session: Session, actor: Owner,
                  body: Annotated[Approval, Body(openapi_examples={"approval": {"value": CHOICE}})]):
    row = await approve(session, body, actor.id)
    return ApiSuccess(status=200, message="Gold selling rate approved.", data=RateData.model_validate(row, from_attributes=True))
