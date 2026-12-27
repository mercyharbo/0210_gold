from datetime import datetime, timezone

from sqlalchemy import select

from app.core.config import get_settings
from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldRate
from app.modules.orders.services.commerce_common import advisory
from app.modules.pricing.models.gold import GoldPurity
from app.modules.pricing.models.market import MarketObservation
from app.modules.pricing.schemas.gold import ManualRateBody
from app.modules.pricing.schemas.market import Approval, MarketReview
from app.modules.pricing.services.market_feed import reference_rate
from app.modules.pricing.services.rate_writes import conflict, set_manual_rate


async def latest(session):
    return await session.scalar(select(MarketObservation).order_by(
        MarketObservation.gold_at.desc(), MarketObservation.fx_at.desc()).limit(1))


async def current(session):
    sample = await latest(session) if get_settings().gold_market_enabled else None
    if not sample or sample.expires_at <= datetime.now(timezone.utc):
        raise AppError(code="MARKET_UNAVAILABLE", message="No fresh gold reference is available.", status_code=409)
    return sample


async def review(session):
    sample = await current(session)
    rows = await session.execute(select(GoldPurity.karat, GoldRate.revision).outerjoin(
        GoldRate, (GoldRate.karat == GoldPurity.karat) & (GoldRate.basis == "selling")).where(GoldPurity.is_active.is_(True)))
    choices = [Approval(observation_id=sample.id, karat=karat, rate=reference_rate(sample, karat),
                        expected_revision=revision) for karat, revision in rows]
    return MarketReview(gold_at=sample.gold_at, fx_at=sample.fx_at, expires_at=sample.expires_at,
                        choices=sorted(choices, key=lambda row: int(row.karat[:-1])))


async def approve(session, body, actor_id):
    await advisory(session, "catalog:gold-pricing")
    sample = await current(session)
    if str(body.observation_id) != sample.id or body.rate != reference_rate(sample, body.karat):
        conflict()
    rate = ManualRateBody(rate=body.rate, basis="selling", observed_at=sample.gold_at,
                          source_label=f"Gold API / ExchangeRate-API {sample.id}",
                          expected_revision=body.expected_revision)
    return await set_manual_rate(session, body.karat, rate, actor_id, expires_at=sample.expires_at)
