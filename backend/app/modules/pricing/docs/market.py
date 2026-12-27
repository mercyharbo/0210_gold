from app.modules.pricing.docs.gold import RATE_DATA, responses

SELECTION = {"observation_id": "76d2d3cb-766b-4f8b-8e94-149bb9049d7a", "karat": "18k",
             "supplier_revision": "00000000-0000-4000-8000-000000000002",
             "expected_revision": "c7aabbad-e9ad-460e-8f4f-bf83042dac16"}
CHOICE = {**SELECTION, "rate": "112500.00", "supplier_rate": "120000.00", "selling_rate": "135000.00",
          "supplier_observed_at": RATE_DATA["observed_at"], "selling_expires_at": "2026-12-18T07:00:00Z", "suggested_rate": "138000.00"}
REFERENCE = {"gold_at": RATE_DATA["observed_at"], "fx_at": "2026-12-17T00:00:00Z",
             "usd_per_ounce": "3110.34768", "ngn_per_usd": "1500", "reference_24k": "150000.00",
             "default_markup_percent": "15", "expires_at": "2026-12-18T09:00:00Z", "choices": [CHOICE]}
PROPOSAL = {**SELECTION, "basis": "supplier", "markup_percent": "15"}
PREVIEW = {"proposal": PROPOSAL, "selling_rate": "138000.00", "change": "3000.00", "change_percent": "2.22",
           "gross_spread": "18000.00", "warnings": []}
CONFIRM = {**PROPOSAL, "confirmed_rate": "138000.00", "acknowledge_warnings": False}
SAVED = {**RATE_DATA, "rate": "138000.00", "expires_at": "2026-12-19T09:01:00Z",
         "source_label": "Gold API / ExchangeRate-API " + SELECTION["observation_id"] + " (supplier +15%)"}
UNAVAILABLE = ("MARKET_UNAVAILABLE", "No gold reference has been collected yet.")
CONFLICT = ("GOLD_RATE_CHANGED", "Gold rates changed. Reload them before saving.")
ACCESS = ("Verified super_admin with implicit gold_rates.update required. Reads stored observations only. "
          "Disabled, absent or stale references return 409 MARKET_DISABLED, MARKET_UNAVAILABLE or MARKET_EXPIRED. "
          "All datetimes include timezone. NGN per alloy gram. Exchange rates by https://www.exchangerate-api.com. ")
WRITE = ACCESS + (
    "JSON. Cookie writes require trusted Origin and X-CSRF-Token. Supply the observation ID, enabled karat and "
    "both reviewed revisions (explicit null for absent rates). Changes return 409 GOLD_RATE_CHANGED. "
    "Choose supplier or market with markup_percent >0 through 100, or custom with custom_rate alone. "
    "Invalid proposals and disabled purities return 422. "
)


def market_responses(message, data, conflict=CONFLICT):
    result = responses(message, data, conflict=conflict)
    error = {"code": "INVALID_MARKET_PROPOSAL",
             "message": "Choose a market reference or custom rate when supplier cost is unavailable."}
    result[422] = {**result[422], "content": {"application/json": {"example": {
        "success": False, "status": 422, "error": {**error, "fieldErrors": {"basis": [error["message"]]}},
    }}}}
    return result
