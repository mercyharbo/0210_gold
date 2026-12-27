from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy import select

from app.core.config import get_settings
from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldRate
from app.modules.orders.services.commerce_common import advisory
from app.modules.pricing.models.gold import GoldPurity
from app.modules.pricing.models.market import MarketObservation
from app.modules.pricing.schemas.gold import ManualRateBody
from app.modules.pricing.schemas.market import MarketChoice, MarketPreview, MarketProposal, MarketReview
from app.modules.pricing.services.market_feed import reference_rate
from app.modules.pricing.services.rate_writes import conflict, enabled_purities, set_manual_rate


async def latest(session):
    return await session.scalar(select(MarketObservation).order_by(
        MarketObservation.gold_at.desc(), MarketObservation.fx_at.desc()).limit(1))


def require_market():
    if not get_settings().gold_market_enabled:
        raise AppError(code="MARKET_DISABLED", message="Market pricing is disabled.", status_code=409)


async def current(session):
    require_market()
    sample = await latest(session)
    if not sample:
        raise AppError(code="MARKET_UNAVAILABLE", message="No gold reference has been collected yet.", status_code=409)
    if sample.expires_at <= datetime.now(timezone.utc):
        raise AppError(code="MARKET_EXPIRED", message="The market reference has expired. Wait for a fresh observation.", status_code=409)
    return sample


def rounded(amount):
    return amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def marked_up(cost, percent):
    return rounded(cost * (1 + percent / 100))


async def rate_pairs(session):
    rows = (await session.scalars(select(GoldRate).execution_options(populate_existing=True))).all()
    return {(row.karat, row.basis): row for row in rows}


def choice(sample, karat, rates):
    selling = rates.get((karat, "selling"))
    supplier = rates.get((karat, "supplier"))
    cost = supplier.rate if supplier and (
        not supplier.expires_at or supplier.expires_at > datetime.now(timezone.utc)
    ) else None
    suggested = marked_up(cost, get_settings().gold_market_markup_percent) if cost else None
    return MarketChoice(
        observation_id=sample.id, karat=karat, rate=reference_rate(sample, karat),
        expected_revision=selling.revision if selling else None, selling_rate=selling.rate if selling else None,
        selling_expires_at=selling.expires_at if selling else None,
        supplier_revision=supplier.revision if supplier else None, supplier_rate=cost,
        supplier_observed_at=supplier.observed_at if supplier else None,
        suggested_rate=suggested if suggested and suggested < 10**14 else None,
    )


async def review(session):
    sample = await current(session)
    karats = (await session.scalars(select(GoldPurity.karat).where(GoldPurity.is_active.is_(True)))).all()
    rates = await rate_pairs(session)
    return MarketReview(
        gold_at=sample.gold_at, fx_at=sample.fx_at, expires_at=sample.expires_at,
        usd_per_ounce=sample.usd_per_ounce, ngn_per_usd=sample.ngn_per_usd, reference_24k=reference_rate(sample, "24k"),
        default_markup_percent=get_settings().gold_market_markup_percent,
        choices=[choice(sample, k, rates) for k in sorted(karats, key=lambda k: int(k[:-1]))],
    )


def invalid(field, message):
    raise AppError(code="INVALID_MARKET_PROPOSAL", message=message, status_code=422, field_errors={field: [message]})


def calculate(row, body):
    if (row.observation_id != body.observation_id or row.expected_revision != body.expected_revision
            or row.supplier_revision != body.supplier_revision):
        conflict()
    final = body.custom_rate
    if body.basis != "custom":
        cost = row.supplier_rate if body.basis == "supplier" else row.rate
        if not cost:
            invalid("basis", "Choose a market reference or custom rate when supplier cost is unavailable.")
        final = marked_up(cost, body.markup_percent)
        if final >= 10**14:
            invalid("markup_percent", "The proposed rate exceeds the supported amount.")
    change = final - row.selling_rate if row.selling_rate else None
    percent = rounded(change * 100 / row.selling_rate) if row.selling_rate else None
    spread = final - row.supplier_rate if row.supplier_rate else None
    warnings = []
    if final == row.rate:
        warnings.append("This matches the raw market price. Check that expenses and profit are covered.")
    if spread is None:
        warnings.append("No current supplier cost is available to check this price.")
    elif spread <= 0:
        warnings.append("This rate is at or below supplier cost before other expenses.")
    if percent is not None and abs(percent) >= 10:
        warnings.append("This changes the selling rate by at least 10%.")
    return MarketPreview(proposal=body, selling_rate=final, change=change, change_percent=percent,
                         gross_spread=spread, warnings=warnings)


async def preview(session, body):
    sample = await current(session)
    await enabled_purities(session, [body.karat])
    return calculate(choice(sample, body.karat, await rate_pairs(session)), body)


async def approve(session, body, actor_id, *, actor_name=None):
    require_market()
    await advisory(session, "catalog:gold-pricing")
    sample = await current(session)
    await enabled_purities(session, [body.karat])
    proposal = MarketProposal.model_validate(body.model_dump(include=set(MarketProposal.model_fields)))
    reviewed = choice(sample, body.karat, await rate_pairs(session))
    result = calculate(reviewed, proposal)
    if body.confirmed_rate != result.selling_rate:
        conflict()
    if result.warnings and not body.acknowledge_warnings:
        invalid("acknowledge_warnings", "Review and acknowledge the pricing warnings before approval.")
    method = "custom" if body.basis == "custom" else f"{body.basis} +{body.markup_percent}%"
    rate = ManualRateBody(rate=result.selling_rate, basis="selling", observed_at=sample.gold_at,
                          source_label=f"Gold API / ExchangeRate-API {sample.id} ({method})",
                          expected_revision=body.expected_revision)
    decision = {
        "method": {"custom": "custom", "market": "market_markup", "supplier": "supplier_markup"}[body.basis],
        "market_reference": reviewed.rate,
        "supplier_cost": reviewed.supplier_rate,
        "markup_percent": body.markup_percent,
    }
    return await set_manual_rate(session, body.karat, rate, actor_id, actor_name=actor_name,
                                 decision=decision, approval_deadline=sample.expires_at,
                                 expires_at=datetime.now(timezone.utc) + timedelta(hours=48))
