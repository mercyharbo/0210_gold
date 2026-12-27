from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

from sqlalchemy import select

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


def record_version(session, karat, rate, metadata, actor_id, actor_name, expires_at, decision):
    identifier = str(uuid4())
    session.add(GoldRateVersion(id=identifier, karat=karat, rate=rate, basis=metadata.basis,
        source_label=metadata.source_label, observed_at=metadata.observed_at, actor_id=actor_id, action="set",
        recorded_at=datetime.now(timezone.utc), actor_name=actor_name, expires_at=expires_at,
        **(decision or {"method": "manual"})))
    return identifier


async def set_manual_rate(session, karat, body, actor_id, *, expires_at=None, approval_deadline=None,
                          actor_name=None, decision=None):
    await advisory(session, "catalog:gold-pricing")
    await enabled_purities(session, [karat])
    if body.observed_at > datetime.now(timezone.utc) + timedelta(minutes=5):
        raise AppError(code="INVALID_RATE_TIME", message="Rate observation time cannot be in the future.", status_code=422,
                       field_errors={"observed_at": ["Enter when the rate was checked."]})
    current = await session.get(GoldRate, (karat, body.basis), populate_existing=True)
    expected = str(body.expected_revision) if body.expected_revision else None
    if (current and (not expected or expected != current.revision)) or (not current and expected is not None):
        conflict()
    if body.basis == "selling":
        others = (await session.scalars(select(GoldRate).where(
            GoldRate.basis == "selling", GoldRate.karat != karat
        ))).all()
        proposed = SimpleNamespace(karat=karat, revision=None, **body.model_dump(exclude={"expected_revision"}))
        await validate_rate_replacement(session, RateBook([*others, proposed]))
    if approval_deadline is not None and approval_deadline <= datetime.now(timezone.utc):
        conflict()
    if expires_at is not None and expires_at <= datetime.now(timezone.utc):
        conflict()
    revision = record_version(session, karat, body.rate, body, actor_id, actor_name, expires_at, decision)
    row = current or GoldRate(karat=karat, basis=body.basis)
    for field in ("rate", "basis", "source_label", "observed_at"):
        setattr(row, field, getattr(body, field))
    row.revision = revision
    row.expires_at = expires_at
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return row
