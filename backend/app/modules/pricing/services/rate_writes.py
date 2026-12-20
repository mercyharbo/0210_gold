from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

from sqlalchemy import delete, select

from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldRate
from app.modules.catalog.services.catalog_publication import validate_rate_replacement
from app.modules.orders.services.commerce_common import advisory
from app.modules.pricing.models.gold import GoldPurity, GoldRateVersion
from app.modules.pricing.services.rate_reads import RateBook


def conflict():
    raise AppError(code="GOLD_RATE_CHANGED", message="Gold rates changed. Reload them before saving.", status_code=409)


async def enabled_purities(session, karats):
    enabled = set((await session.scalars(select(GoldPurity.karat).where(GoldPurity.is_active.is_(True)))).all())
    if any(karat not in enabled for karat in karats):
        raise AppError(code="GOLD_PURITY_DISABLED", message="Enable the selected purity before saving its rate.", status_code=422,
                       field_errors={"karat": ["Choose an enabled purity."]})


def record_version(session, karat, rate, metadata, actor_id, action="set"):
    identifier = str(uuid4())
    session.add(GoldRateVersion(id=identifier, karat=karat, rate=rate, basis=metadata.basis,
        source_label=metadata.source_label, observed_at=metadata.observed_at, actor_id=actor_id, action=action))
    return identifier


async def replace_manual_rates(session, body, actor_id):
    """Legacy all-rate endpoint: preserve provenance basis, audit every replacement/removal."""
    await advisory(session, "catalog:gold-pricing")
    await enabled_purities(session, body.rates)
    current = {row.karat: row for row in (await session.scalars(select(GoldRate))).all()}
    if any(row.expires_at is not None for row in current.values()):
        conflict()
    proposed = []
    for karat, amount in body.rates.items():
        previous = current.get(karat)
        proposed.append(SimpleNamespace(karat=karat, rate=amount,
            basis=previous.basis if previous else "supplier", source_label="Manual bulk update",
            observed_at=None, revision=None))
    await validate_rate_replacement(session, RateBook(proposed))
    for karat, previous in current.items():
        if karat not in body.rates:
            record_version(session, karat, None, previous, actor_id, "removed")
    await session.execute(delete(GoldRate))
    for metadata in proposed:
        revision = record_version(session, metadata.karat, metadata.rate, metadata, actor_id)
        session.add(GoldRate(karat=metadata.karat, rate=metadata.rate, revision=revision,
                            basis=metadata.basis, source_label=metadata.source_label, observed_at=None))
    await session.commit()


async def set_manual_rate(session, karat, body, actor_id, *, expires_at=None):
    await advisory(session, "catalog:gold-pricing")
    await enabled_purities(session, [karat])
    if body.observed_at > datetime.now(timezone.utc) + timedelta(minutes=5):
        raise AppError(code="INVALID_RATE_TIME", message="Rate observation time cannot be in the future.", status_code=422,
                       field_errors={"observed_at": ["Enter when the rate was checked."]})
    rows = list((await session.scalars(select(GoldRate))).all())
    current = next((row for row in rows if row.karat == karat), None)
    if (current and str(body.expected_revision) != current.revision) or (not current and body.expected_revision is not None):
        conflict()
    proposed = SimpleNamespace(karat=karat, **body.model_dump(exclude={"expected_revision"}))
    await validate_rate_replacement(session, RateBook([row for row in rows if row.karat != karat] + [proposed]))
    if expires_at is not None and expires_at <= datetime.now(timezone.utc):
        conflict()
    revision = record_version(session, karat, body.rate, body, actor_id)
    row = current or GoldRate(karat=karat)
    for field in ("rate", "basis", "source_label", "observed_at"):
        setattr(row, field, getattr(body, field))
    row.revision = revision
    row.expires_at = expires_at
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return row
