from app.modules.catalog.docs.catalog_docs import ERRORS
from app.modules.pricing.docs.gold import PRODUCT_PRICING

GUIDE_BODY = {"kind": "care", "title": "Owner-approved care guide",
              "content_markdown": "Follow the care instructions supplied with your item.", "is_active": False}
GUIDE_EXAMPLES = {
    "care": {"value": GUIDE_BODY},
    "authenticity": {"value": {
        "kind": "authenticity", "title": "Checking product details",
        "content_markdown": "Review the listed material and purity for your specific piece.",
        "is_active": False,
    }},
}
GUIDE_DATA = {**GUIDE_BODY, "id": "00000000-0000-4000-8000-000000000001",
              "created_at": "2026-12-17T10:00:00Z", "updated_at": "2026-12-17T10:00:00Z"}


def guide_responses(message, status=200, *, listing=False):
    data = {"items": [GUIDE_DATA], "total": 1, "page": 1, "page_size": 24} if listing else GUIDE_DATA
    responses = {**ERRORS, status: {"description": message, "content": {"application/json": {"example": {
        "success": True, "status": status, "message": message, "data": data,
    }}}}}
    for code, name, text in ((404, "GUIDE_NOT_FOUND", "Product guide was not found."),
                              (409, "GUIDE_KIND_IMMUTABLE", "A product guide's kind cannot be changed.")):
        responses[code] = {**ERRORS[code], "content": {"application/json": {"example": {
            "success": False, "status": code, "error": {"code": name, "message": text},
        }}}}
    responses[409]["content"]["application/json"]["example"]["error"]["fieldErrors"] = {
        "kind": ["Create a separate guide for a different kind."]}
    return responses


def content_failures():
    return {422: {**ERRORS[422], "content": {"application/json": {"examples": {
        "categorySetup": {"value": {"success": False, "status": 422, "error": {
            "code": "CATEGORY_SKU_REQUIRED", "message": "Configure this category's SKU code before adding products.",
            "fieldErrors": {"category_id": ["Configure this category's SKU code before adding products."]}}}},
        "invalidGuide": {"value": {"success": False, "status": 422, "error": {
            "code": "INVALID_PRODUCT_CONTENT", "message": "Choose an existing care guide.",
            "fieldErrors": {"care_guide_id": ["Choose an existing care guide."]}}}},
        "invalidField": {"value": ERRORS[422]["content"]["application/json"]["example"]},
    }}}}}


def category_conflict():
    return {409: {**ERRORS[409], "content": {"application/json": {"examples": {
        "immutableCode": {"value": {"success": False, "status": 409, "error": {
            "code": "SKU_CODE_IMMUTABLE", "message": "An assigned category SKU code cannot be changed.",
            "fieldErrors": {"sku_code": ["Keep the assigned SKU code."]}}}},
        "catalogConflict": {"value": ERRORS[409]["content"]["application/json"]["example"]},
    }}}}}


GUIDE_DESCRIPTION = (
    "Verified admin/super_admin via backend cookie session or bearer identity. Cookie mutations require trusted Origin "
    "and X-CSRF-Token. JSON fields: kind=care|sizing|authenticity, title, Markdown content and is_active (default false). "
    "Markdown is source text, never trusted HTML; consumers disable raw HTML and unsafe URLs. Guides are shared: "
    "editing affects every linked product. Kind is immutable (409 GUIDE_KIND_IMMUTABLE). Missing IDs return "
    "404 GUIDE_NOT_FOUND. Invalid fields return 422 VALIDATION_ERROR with error.fieldErrors; dependency failure "
    "returns 503. Deactivation hides public embedded content without deleting product links. No delete operation."
)

CONTENT_DESCRIPTION = (
    " Product content: product_type (jewellery|clothing|footwear|bag|accessory|other), audiences "
    "(women|men|unisex|children), short_description plain text, extended_description_markdown, ordered key_highlights, "
    "material, positive length_mm/width_mm/height_mm, owner-verified authenticity_information, care_guide_id, "
    "size_guide_id and authenticity_guide_id. Shared authenticity guidance supplements product-specific facts. "
    "Guide references must exist and match care/sizing/authenticity (422 INVALID_PRODUCT_CONTENT). "
    "related_product_ids is an ordered unique list of up to 12 existing UUIDs; self-reference is rejected. "
    "Omitted new content fields retain existing values on replacement; send null/empty explicitly to clear. "
    "Legacy description/details remain separate. SKU is server-generated as 0210-CODE-0001, never accepted in writes. "
    "New products require a category SKU code (422 CATEGORY_SKU_REQUIRED); existing SKUs never change on recategorisation. "
    " Fixed-price products may instead supply 1–100 variants with a positive whole NGN price, stock and "
    "size and/or color. All rows use the same dimensions. image_ids is an ordered selection from images. "
    "Variant SKU suffixes are server-assigned. Parent stock, price, pricing_type, sizes and colors are derived. "
    "On PUT send variant_revision and every retained ID. Stale edits return 409 VARIANTS_CHANGED. "
    "A missing list returns 409 VARIANTS_REQUIRED. Omitted combinations retire only with zero stock and no holds "
    "(409 VARIANT_IN_USE). Invalid combinations return 422 INVALID_VARIANT. Only configured-price drafts "
    "without holds can convert by distributing the exact expected_stock (409 VARIANT_MODE_LOCKED or STOCK_CHANGED). "
    "The storefront display price is the lowest currently purchasable amount, or unavailable if sold out."
)

CONTENT_DESCRIPTION += PRODUCT_PRICING
CONTENT_DESCRIPTION += (" Changing a fixed product count requires the previous top-level expected_stock. "
                        "Stale changes return 409 STOCK_CHANGED. Aggregate stock changes enter inventory history.")

CATEGORY_DESCRIPTION = (
    " Optional sku_code is 2–4 uppercase ASCII letters and immutable once assigned "
    "(409 SKU_CODE_IMMUTABLE). Known category names infer BR/NC/ER/RG/PD/AN/WT/JS/SH/BG/TS on save. "
    "Categories may share a code; allocation uses one atomic database counter per code. "
    "Existing product codes are stable across category edits, deletions and category moves. "
    "Send an explicit code for other category names before creating products."
)

CONTENT_DESCRIPTION += (
    " Availability: availability_mode=owned_stock (default) or supplier, with supplier_available=false by default. "
    "Supplier purchases require explicit true and active selections, never reduce physical stock and await merchant "
    "acceptance after verified payment. No supplier inventory guarantee or delivery promise. Omitted sourcing fields "
    "retain saved values on replacement. Changing mode with live payment holds returns 409 STOCK_RESERVED. "
    "stock/available_stock always describe physical pieces, not supplier capacity; supplier_available describes "
    "sourcing availability. Price availability is separate from purchase availability."
)
