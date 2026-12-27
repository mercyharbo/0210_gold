from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from pydantic import ValidationError

from app.core.errors import AppError
from app.modules.catalog.models.catalog import StoreSettings
from app.modules.catalog.schemas.catalog_settings import SettingsBody
from app.modules.catalog.schemas.settings_edit import AdminSettings, DeliveryEdit, EditStamp, GeneralEdit
from app.modules.orders.services.commerce_common import advisory

CONFLICT = "Settings changed since you opened this section. Review the latest values before saving."
CONTROL = {"section", "expected_revision", "delivery_mode"}


def public_settings(row):
    values = row.values if row else {}
    return SettingsBody.model_validate({key: values[key] for key in SettingsBody.model_fields if key in values})


def delivery_mode(settings):
    if not settings.local_shipping_fee:
        return "included"
    return "threshold" if settings.free_shipping_threshold else "flat"


def delivery_fee(settings, subtotal):
    threshold = settings.free_shipping_threshold
    if threshold > 0 and subtotal >= threshold:
        return Decimal(0)
    return settings.local_shipping_fee


def admin_settings(row):
    public = public_settings(row)
    edits = (row.section_edits or {}) if row else {}
    return AdminSettings(**public.model_dump(), delivery_mode=delivery_mode(public),
                         general_edit=edits.get("general"), delivery_edit=edits.get("delivery"))


def check_revision(edits, section, expected):
    actual = edits.get(section, {}).get("revision")
    if actual != (str(expected) if expected else None):
        raise AppError(status_code=409, code="SETTINGS_CHANGED", message=CONFLICT)


def validate_legacy(settings):
    values = settings.model_dump()
    for section, model in (("general", GeneralEdit), ("delivery", DeliveryEdit)):
        fields = {key: values[key] for key in model.model_fields if key in values}
        if section == "delivery":
            fields["delivery_mode"] = delivery_mode(settings)
        try:
            model(section=section, expected_revision=None, **fields)
        except ValidationError as exc:
            raise AppError(status_code=422, code="INVALID_SETTINGS",
                           message="Review contact details, delivery fees and delivery dates.") from exc


async def save_settings(session, actor, body, legacy_revisions=None):
    # Serialize creation too, since there may be no row to lock on the first write.
    await advisory(session, "catalog-settings:1")
    row = await session.get(StoreSettings, 1, with_for_update=True, populate_existing=True)
    edits = dict(row.section_edits or {}) if row else {}
    if legacy_revisions is not None:
        for section, revision in legacy_revisions.items():
            check_revision(edits, section, revision)
        validate_legacy(body)
        sections = ("general", "delivery")
    else:
        check_revision(edits, body.section, body.expected_revision)
        sections = (body.section,)

    if not row:
        row = StoreSettings(id=1, values={})
        session.add(row)
    row.values = {**row.values, **body.model_dump(mode="json", exclude=CONTROL)}
    for section in sections:
        edits[section] = EditStamp(revision=uuid4(), actor_id=actor.id, actor_name=actor.name or None,
                                   updated_at=datetime.now(timezone.utc)).model_dump(mode="json")
    row.section_edits = edits
    result = admin_settings(row)
    await session.commit()
    return result
