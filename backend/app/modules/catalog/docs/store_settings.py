from app.modules.catalog.schemas.catalog_settings import SettingsBody
from app.modules.catalog.services.store_settings import CONFLICT
from app.schemas.envelope import ApiFailure

GENERAL = {"section": "general", "expected_revision": None, "store_name": "0210 Gold",
           "support_email": "support@example.com", "support_phone": "", "whatsapp_number": "",
           "business_hours": "", "store_address": ""}
TERMS = {"delivery_mode": "threshold", "local_shipping_fee": "2500.00", "free_shipping_threshold": "100000.00"}
DELIVERY = {**TERMS, "section": "delivery", "expected_revision": None, "delivery_coverage": "",
            "delivery_min_days": None, "delivery_max_days": None, "delivery_day_type": None}
PREVIEW = {**TERMS, "subtotal": "100000.00"}
PUBLIC = SettingsBody(store_name="0210 Gold", support_email="support@example.com").model_dump(mode="json")
STAMP = {"revision": "6bc8ee93-a42c-4daf-978b-7aece83d708b", "actor_name": "Example operator",
         "actor_id": "example-admin", "updated_at": "2026-12-27T10:00:00Z"}
ADMIN = {**PUBLIC, "delivery_mode": "included", "general_edit": STAMP, "delivery_edit": None}
LOADED = "Settings loaded."
SAVED = "Settings saved."
CALCULATED = "Delivery preview calculated."
AUTH = "Verified admin session or bearer. Cookie writes and previews require a trusted Origin and X-CSRF-Token. "
UNAVAILABLE = ("DATABASE_UNAVAILABLE", "This service is temporarily unavailable. Please try again.")
ERRORS = {
    401: ("UNAUTHENTICATED", "Sign in to continue."),
    403: ("FORBIDDEN", "You do not have permission to do this."),
    409: ("SETTINGS_CHANGED", CONFLICT),
    422: ("VALIDATION_ERROR", "The request contains invalid fields."),
    503: UNAVAILABLE,
}


def responses(message, data, *, public=False, read=False, preview=False):
    result = {200: {"description": message, "content": {"application/json": {"example": {
        "success": True, "status": 200, "message": message, "data": data,
    }}}}}
    for status, (code, detail) in ERRORS.items():
        if (public and status != 503) or (read and status == 422):
            continue
        if status == 409 and (read or preview):
            code, detail = "PROFILE_NOT_INITIALIZED", "Initialize your profile to continue."
        error = {"code": code, "message": detail}
        if status == 422:
            field = "general.store_name" if message == SAVED and "general_edit" in data else "local_shipping_fee"
            error["fieldErrors"] = {field: ["Field required"]} if field == "general.store_name" else {
                field: ["Input should be greater than or equal to 0"]}
        result[status] = {"model": ApiFailure, "description": detail, "content": {"application/json": {"example": {
            "success": False, "status": status, "error": error,
        }}}}
    return result
