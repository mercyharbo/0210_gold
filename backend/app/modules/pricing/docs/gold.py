from app.modules.catalog.docs.catalog_docs import ERRORS

RATE_BODY = {"rate": "140000.00", "basis": "selling", "source_label": "Owner-approved selling rate",
             "observed_at": "2026-12-17T09:00:00Z", "expected_revision": None}
RATE_DATA = {"karat": "18k", "rate": "140000.00", "basis": "selling", "source_label": RATE_BODY["source_label"],
             "revision": "00000000-0000-4000-8000-000000000001", "observed_at": RATE_BODY["observed_at"],
             "updated_at": "2026-12-17T09:01:00Z"}
SUPPLIER_BODY = {**RATE_BODY, "basis": "supplier", "rate": "120000.00", "source_label": "Supplier quote"}
SUPPLIER_DATA = {**RATE_DATA, **{key: SUPPLIER_BODY[key] for key in ("basis", "rate", "source_label")},
                 "revision": "00000000-0000-4000-8000-000000000002"}
HISTORY = {
    "total": 1, "page": 1, "page_size": 24, "summary": {"supplier": 0, "selling": 1, "approvals": 1},
    "actors": [{"id": "operator-1", "name": "Store owner"}],
    "items": [{
        "id": RATE_DATA["revision"], "karat": "18k", "basis": "selling", "action": "set",
        "rate": "138000.00", "previous_rate": "120000.00", "change": "18000.00", "change_percent": "15.00",
        "method": "supplier_markup", "source_label": "Reviewed market rate", "observed_at": RATE_DATA["observed_at"],
        "recorded_at": RATE_DATA["updated_at"], "actor_id": "operator-1", "actor_name": "Store owner",
        "market_reference": "112500.00", "supplier_cost": "120000.00", "markup_percent": "15",
        "gross_spread": "18000.00", "expires_at": "2026-12-19T09:01:00Z",
    }],
}


def responses(message, data, *, conflict=None, errors=(401, 403, 422, 503)):
    result = {**{code: ERRORS[code] for code in errors}, 200: {"description": message, "content": {"application/json": {"example": {
        "success": True, "status": 200, "message": message, "data": data,
    }}}}}
    if conflict:
        result[409] = {**ERRORS[409], "content": {"application/json": {"example": {
            "success": False, "status": 409, "error": {"code": conflict[0], "message": conflict[1]},
        }}}}
    return result


PRICE_EXAMPLE = {"amount": 297500, "currency": "NGN", "available": True, "karat": "18k", "breakdown": {
    "currency": "NGN", "karat": "18k", "weight_grams": "2.125", "selling_rate_per_gram": "140000.00",
    "rate_revision": RATE_DATA["revision"], "rate_observed_at": RATE_BODY["observed_at"],
    "gold_amount": "297500.00", "making_charge": "0.00", "retail_fixed": "0.00",
    "retail_per_gram_amount": "0.00", "retail_percentage_amount": "0.00",
    "rounding_adjustment": "0.00", "total": 297500,
}}


ADMIN = ("Verified administrator; cookie mutations require trusted Origin and X-CSRF-Token. "
         "Existing gold_rates.view/update permissions are enforced; super_admin holds them implicitly. "
         "No provider request, FX conversion or automatic rate activation occurs. All amounts are NGN per gram of the "
         "designated alloy, not per fine-gold gram; do not multiply by karat/24 again. "
         "Supplier basis and private source labels never appear in a public price breakdown. "
         "Public breakdown requires selling basis and product show_gold_breakdown=true. "
         "Invalid fields return 422 VALIDATION_ERROR; disabled purity 422 GOLD_PURITY_DISABLED, future observation "
         "422 INVALID_RATE_TIME; stale revision 409 GOLD_RATE_CHANGED; incompatible active products "
         "409 ACTIVE_PRODUCT_RATE_CONFLICT. Database failures use the safe 503 envelope. ")

PRODUCT_PRICING = (
    " Gold prices use weight times the all-inclusive selling rate. Supplier costs cannot price a purchase. "
    "Product gold retail additions and making_charge must be zero (422 VALIDATION_ERROR). Explicitly clear "
    "retained additions on old drafts (422 GOLD_CHARGES_INCLUDED). Show_gold_breakdown is opt-in and requires approved "
    "selling-basis rates for all published selections (422 SELLING_RATE_REQUIRED). New pricing fields omitted from "
    "PUT retain their prior values; send explicit zero/false to clear. No existing prices are automatically marked up. "
    "Switching a saved gold product to fixed price with retained additions returns 422 GOLD_ADDITIONS_REQUIRE_GOLD "
    "with is_gold_karat_priced field feedback; explicitly clear the additions/toggle first. "
    "Final positive NGN totals are rounded half-up to whole naira, consistently in filters, previews and checkout. "
    "Breakdown component amounts use cents; rounding_adjustment reconciles them exactly with total. "
    "Existing paid/created order snapshots are never repriced; changed pending quotes require renewed review."
)
