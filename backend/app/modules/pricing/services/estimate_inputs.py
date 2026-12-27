from datetime import datetime, timedelta, timezone

from app.core.errors import AppError
from app.modules.catalog.models.catalog import StoreSettings
from app.modules.catalog.schemas.catalog_settings import SettingsBody
from app.modules.pricing.services.estimate import estimate_costs
from app.modules.pricing.services.market import rate_pairs
from app.modules.pricing.services.rate_writes import enabled_purities

CHANGED = "The supplier rate changed or expired. Review the latest rate and calculate again."


async def calculate_estimate(session, body):
    warnings = []
    saved = current = None
    if body.karat:
        await enabled_purities(session, [body.karat])
        rates = await rate_pairs(session)
        now = datetime.now(timezone.utc)
        if body.supplier_revision:
            row = rates.get((body.karat, "supplier"))
            if not row or row.revision != str(body.supplier_revision) or (row.expires_at and row.expires_at <= now):
                raise AppError(status_code=409, code="GOLD_RATE_CHANGED", message=CHANGED)
            saved = row.rate
            if not row.observed_at or row.observed_at < now - timedelta(days=1):
                warnings.append("The supplier rate is undated or over 24 hours old. Confirm it before pricing.")
        selling = rates.get((body.karat, "selling"))
        if selling and (not selling.expires_at or selling.expires_at > now):
            current = selling.rate
    result = estimate_costs(body, saved_rate=saved, current_rate=current, warnings=warnings)
    if body.customer_delivery:
        row = await session.get(StoreSettings, 1)
        settings = SettingsBody.model_validate(row.values if row else {})
        threshold = settings.free_shipping_threshold
        if settings.local_shipping_fee > 0 and (not threshold or result.evaluated_total < threshold):
            result.warnings.append("Checkout may also charge delivery at this subtotal. Check for double counting.")
    return result
