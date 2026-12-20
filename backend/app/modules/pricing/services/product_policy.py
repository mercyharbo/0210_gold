from app.core.errors import AppError
from app.modules.pricing.schemas.gold import GoldAdjustments


def effective_pricing(body, existing):
    retained = {field: getattr(existing, field) for field in GoldAdjustments.model_fields
                if existing is not None and field not in body.model_fields_set}
    values = body.model_dump() | retained
    if not body.is_gold_karat_priced and any(values[field] for field in GoldAdjustments.model_fields):
        message = "Clear gold retail additions and the price breakdown before switching to configured pricing."
        raise AppError(code="GOLD_ADDITIONS_REQUIRE_GOLD", message=message, status_code=422,
                       field_errors={"is_gold_karat_priced": [message]})
    return type(body).model_validate(values)
