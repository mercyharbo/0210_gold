from typing import Annotated

from fastapi import APIRouter, Body, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.db.session import get_db_session
from app.modules.catalog.schemas.catalog_settings import RateData
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import require_admin, require_permission
from app.modules.pricing.docs.gold import responses
from app.modules.pricing.docs.market import (
    ACCESS, CONFIRM, PREVIEW, PROPOSAL, REFERENCE, SAVED, UNAVAILABLE, WRITE, market_responses,
)
from app.modules.pricing.schemas.market import Approval, MarketPreview, MarketProposal, MarketReview
from app.modules.pricing.services.market import approve, preview, review
from app.schemas.envelope import ApiSuccess

router = APIRouter(tags=["gold pricing"], dependencies=[Depends(require_permission("gold_rates.update"))])
Session = Annotated[AsyncSession, Depends(get_db_session)]


async def owner(actor: Profile = Depends(require_admin)):
    if actor.role != "super_admin":
        raise AppError(code="FORBIDDEN", message="Only a super admin can review market rates.", status_code=403)
    return actor


Owner = Annotated[Profile, Depends(owner)]


@router.get("/admin/gold-market", response_model=ApiSuccess[MarketReview], operation_id="reviewGoldMarket",
            summary="Review the latest private gold references", description=ACCESS +
            "Returns source timestamps and up to 24 active purities in ascending order. Review costs before approving.",
            responses=responses("Gold references loaded.", REFERENCE, conflict=UNAVAILABLE, errors=(401, 403, 503)))
async def references(session: Session, actor: Owner):
    return ApiSuccess(status=200, message="Gold references loaded.", data=await review(session))


@router.post("/admin/gold-market/preview", response_model=ApiSuccess[MarketPreview], operation_id="previewGoldMarket",
             summary="Preview one all-inclusive selling rate", description=WRITE +
             "No writes. Rounds half up to kobo once. The gross spread excludes fulfilment expenses.",
             responses=market_responses("Selling rate preview calculated.", PREVIEW))
async def simulate(session: Session, actor: Owner,
                   body: Annotated[MarketProposal, Body(openapi_examples={"proposal": {"value": PROPOSAL}})]):
    return ApiSuccess(status=200, message="Selling rate preview calculated.", data=await preview(session, body))


@router.post("/admin/gold-market/approve", response_model=ApiSuccess[RateData], operation_id="approveGoldMarket",
             summary="Publish one reviewed selling rate", description=WRITE +
             "Resubmit the reviewed proposal with confirmed_rate and acknowledge_warnings if needed. "
             "Recalculates under lock. Changes to the reviewed amount return 409 GOLD_RATE_CHANGED. "
             "Replaces only the selling rate, records private decision inputs and actor name in history and expires 48 hours after approval. Review after 24 hours. "
             "Existing orders are unchanged. Active product conflicts return 409 ACTIVE_PRODUCT_RATE_CONFLICT.",
             responses=market_responses("Gold selling rate approved.", SAVED))
async def publish(session: Session, actor: Owner,
                  body: Annotated[Approval, Body(openapi_examples={"approval": {"value": CONFIRM}})]):
    row = await approve(session, body, actor.id, actor_name=actor.name)
    return ApiSuccess(status=200, message="Gold selling rate approved.", data=RateData.model_validate(row, from_attributes=True))
