from app.modules.catalog.docs.catalog_examples import PRODUCT, ID, IMAGE
from app.schemas.envelope import ApiFailure

PRODUCT_RESPONSE = {
    **PRODUCT, "id": ID, "sku": "0210-PD-0001", "created_at": "2026-11-24T12:00:00Z", "updated_at": "2026-11-24T12:00:00Z",
    "images": [{**IMAGE, "url": "https://storage.example.com/catalog-images/product/image.png", "position": 0}],
    "category": {"name": "Gold jewellery", "slug": "gold-jewellery"},
    "display_price": {"amount": 120000, "currency": "NGN", "available": True, "reason": None, "karat": None},
}


def product_success(message: str, status=200, *, deleted=False):
    return {status: {"description": message, "content": {"application/json": {"example": {
        "success": True, "status": status, "message": message,
        "data": {"deleted": True} if deleted else PRODUCT_RESPONSE,
    }}}}}


def product_update_responses():
    conflicts = {
        "savedDraftRequired": ("GOLD_MODE_LOCKED", "uses_gold_options",
                               "Save this gold product as a draft before switching to configured pricing."),
        "pendingHolds": ("STOCK_RESERVED", "uses_gold_options",
                         "Wait for pending order holds to clear before switching to configured pricing."),
        "variantRevision": ("VARIANTS_CHANGED", "variant_revision", "Reload this product before editing variants."),
    }
    return {
        **product_success("Product updated successfully."),
        409: {"model": ApiFailure, "description": "Pricing mode, reserved stock, stale stock, slug or reference conflict.",
              "content": {"application/json": {"examples": {
                  name: {"value": {"success": False, "status": 409, "error": {
                      "code": code, "message": message, "fieldErrors": {field: [message]},
                  }}} for name, (code, field, message) in conflicts.items()
              }}}},
    }
