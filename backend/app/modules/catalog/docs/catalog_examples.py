"""Sanitized examples; these are documentation, never seeded inventory."""
from copy import deepcopy

ID = "00000000-0000-4000-8000-000000000001"
IMAGE = {"media_id": ID, "alt": "Gold pendant on a neutral background"}
CATEGORY = {"name": "Gold jewellery", "slug": "gold-jewellery", "category_type": "Gold", "sku_code": "PD", "images": []}
PRODUCT = {"name": "Gold pendant", "slug": "gold-pendant", "category_id": ID, "description": "A polished gold pendant.",
           "pricing_type": "fixed", "price": "120000.00", "stock": 3, "status": "active", "images": [IMAGE],
           "sizes": ["one size"], "colors": ["gold"], "gold_karats": ["18k"], "is_gold_karat_priced": False,
           "product_type": "jewellery", "audiences": ["unisex"], "short_description": "A polished gold pendant.",
           "extended_description_markdown": "## Product information\nSee the verified specifications for this piece.",
           "key_highlights": ["Pendant design"], "material": "Gold", "related_product_ids": []}
BANNER = {"title": "Considered details", "description": "Explore our latest collection.", "route": "/shop", "is_active": False, "sort_order": 0, "images": [IMAGE]}


def response_message(kind, method, path):
    if kind == "categories":
        if method == "get":
            return "Categories retrieved successfully." if path.endswith("/categories") else "Category retrieved successfully."
        return {"post": "Category created successfully.", "put": "Category updated successfully."}.get(method)
    if kind == "banners":
        return "Banners retrieved successfully."
    if path.endswith("/price"):
        return "Product price calculated."
    if kind == "products" and method == "get":
        return "Product retrieved successfully."
    return None


def add_catalog_examples(schema):
    for path, methods in schema["paths"].items():
        if not path.startswith(("/v1/catalog/", "/v1/admin/")):
            continue
        kind = next((key for key in ("products", "categories", "banners") if f"/{key}" in path), None)
        for method, operation in methods.items():
            if not isinstance(operation, dict) or "responses" not in operation:
                continue
            example = deepcopy({"products": PRODUCT, "categories": CATEGORY, "banners": BANNER}.get(kind, {}))
            if path == "/v1/admin/settings" and method == "patch":
                # FastAPI removes nulls from examples, including required first-edit tokens.
                from app.modules.catalog.docs.store_settings import GENERAL, DELIVERY
                content = operation["requestBody"]["content"]["application/json"]
                content["examples"] = {"business": {"value": deepcopy(GENERAL)}, "delivery": {"value": deepcopy(DELIVERY)}}
            if "requestBody" in operation and (kind or path.endswith(("/gold-rates", "/uploads"))):
                if path.endswith("/gold-rates"):
                    example = {"rates": {"18k": "133700.00", "22k": "163400.00", "24k": "178300.00"}}
                elif path.endswith("/uploads"):
                    example = {"kind": "banner", "content_type": "image/webp", "size": 102400}
                operation["requestBody"]["content"]["application/json"]["example"] = example
                if kind == "products" and method in {"post", "put"}:
                    content = operation["requestBody"]["content"]["application/json"]
                    content.pop("example", None)
                    content["examples"] = {
                        "configured_price": {"value": example},
                        "variants": {"summary": "Independent combinations with assigned gallery images", "value": {
                            "name": "Pendant", "slug": "pendant", "category_id": ID, "description": "Polished pendant",
                            "images": [IMAGE], "status": "active", "variants": [
                                {"size": "s", "color": "gold", "price": "120000", "stock": 1, "image_ids": [ID],
                                 **({"id": "00000000-0000-4000-8000-000000000002"} if method == "put" else {})},
                                {"size": "m", "color": "gold", "price": "130000", "stock": 2}],
                            **({"variant_revision": 1} if method == "put" else {})}},
                        "gold_range": {"summary": "One 1–20g range with three shared pieces", "value": {
                            **PRODUCT, "price": None, "is_gold_karat_priced": True, "uses_gold_options": True,
                            "gold_options": [{"karat": "18k", "weight_grams": "1", "max_weight_grams": 20, "stock": 3}]}}
                    }
            if kind and method != "delete":
                data = deepcopy(example)
                if kind == "banners" and path.startswith("/v1/catalog/"):
                    data["is_active"] = True
                data.update(id=ID, created_at="2026-10-30T12:00:00Z", updated_at="2026-10-30T12:00:00Z")
                data["images"] = [IMAGE | {"url": "https://storage.example.com/catalog-images/product/image.png", "position": 0}]
                if path == "/v1/catalog/categories":
                    operation["responses"]["422"]["content"]["application/json"]["example"] = {
                        "success": False, "status": 422, "error": {
                            "code": "VALIDATION_ERROR", "message": "The request contains invalid fields.",
                            "fieldErrors": {"query.filters_for": ["String should have at most 180 characters"]},
                        },
                    }
                    data.update(product_count=3, description="Explore gold pendants.", is_active=True, is_featured=True,
                                sort_order=1, featured_sort_order=2,
                                filter_options={"sizes": ["one size"], "colors": ["gold"], "gold_karats": ["18k", "22k"]})
                if kind == "products":
                    data["sku"] = "0210-PD-0001"
                    data.update(category={"name": "Gold jewellery", "slug": "gold-jewellery"},
                                display_price={"amount": 120000, "currency": "NGN", "available": True, "reason": None, "karat": None})
                if path.endswith("/price"):
                    data = data["display_price"]
                elif path.endswith(f"/{kind}") and method == "get":
                    data = {"items": [data], "total": 1, "page": 1, "page_size": 24} if kind == "products" else [data]
                if path.endswith("/recommendations"):
                    data = []
                status = "201" if method == "post" else "200"
                operation["responses"][status]["content"]["application/json"].setdefault("example", {
                    "success": True, "status": int(status), "data": data,
                    "message": response_message(kind, method, path)})
    return schema
