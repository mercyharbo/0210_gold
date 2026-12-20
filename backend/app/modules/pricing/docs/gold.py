from app.modules.catalog.docs.catalog_docs import ERRORS

RATE_BODY = {"rate": "140000.00", "basis": "selling", "source_label": "Owner-approved selling rate",
             "observed_at": "2026-12-17T09:00:00Z", "expected_revision": None}
RATE_DATA = {"karat": "18k", "rate": "140000.00", "basis": "selling", "source_label": RATE_BODY["source_label"],
             "revision": "00000000-0000-4000-8000-000000000001", "observed_at": RATE_BODY["observed_at"],
             "updated_at": "2026-12-17T09:01:00Z"}
HISTORY = {"id": RATE_DATA["revision"], "karat": "18k", "rate": "140000.00", "basis": "selling",
           "source_label": RATE_BODY["source_label"], "observed_at": RATE_BODY["observed_at"],
           "recorded_at": RATE_DATA["updated_at"], "actor_id": None, "action": "set"}


def responses(message, data, *, conflict=None, errors=(401, 403, 422, 503)):
    result = {**{code: ERRORS[code] for code in errors}, 200: {"description": message, "content": {"application/json": {"example": {
        "success": True, "status": 200, "message": message, "data": data,
    }}}}}
    if conflict:
        result[409] = {**ERRORS[409], "content": {"application/json": {"example": {
            "success": False, "status": 409, "error": {"code": conflict[0], "message": conflict[1]},
        }}}}
    return result


PRICE_EXAMPLE = {"amount": 314438, "currency": "NGN", "available": True, "karat": "18k", "breakdown": {
    "currency": "NGN", "karat": "18k", "weight_grams": "2.125", "selling_rate_per_gram": "140000.00",
    "rate_revision": RATE_DATA["revision"], "rate_observed_at": RATE_BODY["observed_at"],
    "gold_amount": "297500.00", "making_charge": "0.00", "retail_fixed": "1000.00",
    "retail_per_gram_amount": "1062.50", "retail_percentage_amount": "14875.00",
    "rounding_adjustment": "0.50", "total": 314438,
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
    " Gold additions default to zero: retail_addition_fixed (NGN/item), retail_addition_per_gram "
    "(NGN/selected gram), retail_addition_percent (0..100 markup on the gold component, not profit margin). "
    "They apply only to gold-rate products. Existing legacy making_charge remains an additional fixed charge; "
    "option-priced products keep making_charge=0. Show_gold_breakdown is opt-in and requires explicitly approved "
    "selling-basis rates for all published selections (422 SELLING_RATE_REQUIRED). New pricing fields omitted from "
    "PUT retain their prior values; send explicit zero/false to clear. No existing prices are automatically marked up. "
    "Switching a saved gold product to fixed price with retained additions returns 422 GOLD_ADDITIONS_REQUIRE_GOLD "
    "with is_gold_karat_priced field feedback; explicitly clear the additions/toggle first. "
    "Final positive NGN totals are rounded half-up to whole naira, consistently in filters, previews and checkout. "
    "Breakdown component amounts use cents; rounding_adjustment reconciles them exactly with total. "
    "Existing paid/created order snapshots are never repriced; changed pending quotes require renewed review."
)
