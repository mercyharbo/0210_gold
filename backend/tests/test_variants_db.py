from uuid import uuid4

import pytest

from app.modules.catalog.models.catalog import Category, Product
from app.modules.catalog.models.variant import Variant
from app.modules.media.models.media import Media
from commerce_harness import SHIPPING
from test_commerce_payments import deliver, event, start
from test_commerce_reliability import race, submit


@pytest.fixture
def selections(commerce):
    async def gallery():
        async with commerce.factory() as session:
            image = Media(object_key=f"{uuid4()}.png", kind="product", content_type="image/png", size=100,
                          owner_id=commerce.admin.id, complete=True)
            session.add(image)
            await session.commit()
            return image.id
    commerce.edit(Category, commerce.category.id, sku_code="RG")
    media = commerce.run(gallery())
    body = dict(name="Test selection", slug=f"test-{uuid4()}", category_id=commerce.category.id,
                description="Isolated test", status="active", images=[dict(media_id=media, alt="Studio view")],
                variants=[dict(size="s", color="black", stock=1, price="10000", image_ids=[media]),
                          dict(size="m", color="white", stock=2, price="15000")])
    commerce.activate(commerce.admin)
    data = commerce.call("POST", "admin/products", body, status=201)["data"]
    commerce.activate()
    return body, data


def edit_body(body, data):
    return dict(body, variant_revision=data["variant_revision"],
                variants=[{k: v for k, v in row.items() if k in {"id", "size", "color", "stock", "price", "image_ids"}}
                          for row in data["variants"]])


def quote(commerce, data, variants):
    items = [dict(product_id=data["id"], quantity=1, variant_id=row["id"]) for row in variants]
    return commerce.call("POST", "checkout/quote", dict(items=items, shipping=SHIPPING))["data"]


def test_variant_selection_price_and_paid_snapshots(commerce, selections):
    body, data = selections
    first, second = data["variants"]
    assert data["stock"] == 3 and data["display_price"]["amount"] == 10000
    assert first["sku"] == data["sku"] + "-01" and first["image_ids"] == [body["images"][0]["media_id"]]
    path = "catalog/products/" + data["slug"]
    assert commerce.call("GET", path + "/price?variant_id=" + second["id"])["data"]["amount"] == 15000
    missing = dict(product_id=data["id"], quantity=1)
    for fields in ({}, {"variant_id": str(uuid4())}, {"variant_id": first["id"], "size": "m"}):
        commerce.call("POST", "checkout/quote", dict(items=[missing | fields], shipping=SHIPPING), status=422)
    draft = quote(commerce, data, [first, second])
    assert draft["subtotal"] == "25000.00"
    order = commerce.call("POST", "orders", {"quote_id": draft["id"]}, key=str(uuid4()), status=201)["data"]
    saved = commerce.call("GET", path)["data"]
    assert saved["display_price"]["amount"] == 15000
    assert [v["available_stock"] for v in saved["variants"]] == [0, 1]
    assert order["items"][1]["variant_sku"] == second["sku"]
    commerce.activate(commerce.admin)
    edit = edit_body(body, saved)
    edit["variants"][0]["stock"] = 0
    assert commerce.call("PUT", "admin/products/" + data["id"], edit, status=409)["error"]["code"] == "STOCK_CHANGED"
    commerce.activate()
    _, attempt = start(commerce, order)
    payment = event(attempt, order["total"])
    assert deliver(commerce, payment)["data"]["outcome"] == "applied"
    assert deliver(commerce, payment)["data"]["outcome"] == "duplicate"
    assert commerce.value(Product, data["id"], "stock") == 1
    assert [commerce.value(Variant, row["id"], "stock") for row in data["variants"]] == [0, 1]
    commerce.activate(commerce.admin)
    stale = commerce.call("PUT", "admin/products/" + data["id"], edit_body(body, saved), status=409)
    assert stale["error"]["code"] == "VARIANTS_CHANGED"


def test_concurrent_selection_and_filters(commerce, selections):
    body, data = selections
    first, second = data["variants"]
    quotes = [quote(commerce, data, [row]) for row in [first, first, second]]
    responses = commerce.run(race(*(submit(commerce, q) for q in quotes)))
    assert sorted(r.status_code for r in responses) == [201, 201, 409]
    base = "catalog/products?size=s&color="
    for query, expected in [("white", False), ("black&in_stock=true", False), ("black&in_stock=false", True)]:
        items = commerce.call("GET", base + query)["data"]["items"]
        assert any(row["id"] == data["id"] for row in items) is expected


def test_offline_stock_and_retirement(commerce, selections):
    body, data = selections
    commerce.activate(commerce.admin)
    first, second = data["variants"]
    item = dict(product_id=data["id"], quantity=1, variant_id=first["id"])
    sale = dict(item=item, amount=5000, unit_price=10000, reference=str(uuid4()), receipt=str(uuid4()),
                channel="offline", availability_mode="owned_stock")
    result = commerce.call("POST", "admin/inventory/sales", sale, key=str(uuid4()))["data"]
    assert result["snapshot"]["variant_sku"] == first["sku"]
    assert commerce.value(Variant, first["id"], "stock") == 0
    commerce.call("POST", f"admin/inventory/sales/{result['id']}/close",
                  dict(action="cancelled", reason="Released", restock=True), key=str(uuid4()))
    assert commerce.value(Variant, first["id"], "stock") == 1
    adjust = dict(product_id=data["id"], kind="correction", reason="Count", change=-1,
                  reason_code="count_error", expected_stock=3, expected_option_stock=1)
    commerce.call("POST", "admin/inventory/adjustments", adjust, key=str(uuid4()), status=422)
    commerce.call("POST", "admin/inventory/adjustments", dict(adjust, variant_id=first["id"]), key=str(uuid4()))
    path = "admin/products/" + data["id"]
    edit = edit_body(body, commerce.call("GET", path)["data"])
    edit["variants"].pop(0)
    updated = commerce.call("PUT", path, edit)["data"]
    assert updated["variants"][0]["sku"] == second["sku"]
    edit = edit_body(body, updated)
    edit["variants"].append(dict(body["variants"][0], stock=0))
    restored = commerce.call("PUT", path, edit)["data"]
    assert restored["variants"][0]["sku"] == first["sku"]
    assert restored["variants"][0]["id"] == first["id"]


def test_draft_conversion_and_supplier_order(commerce, selections):
    body, _ = selections
    product = commerce.product(stock=3)
    path = "admin/products/" + product
    commerce.activate(commerce.admin)
    conversion = dict(body, slug=f"converted-{uuid4()}", availability_mode="supplier",
                      supplier_available=True, expected_stock=3)
    assert commerce.call("PUT", path, conversion, status=409)["error"]["code"] == "VARIANT_MODE_LOCKED"
    commerce.edit(Product, product, status="draft")
    invalid = dict(conversion, expected_stock=4)
    assert commerce.call("PUT", path, invalid, status=409)["error"]["code"] == "STOCK_CHANGED"
    assert commerce.call("PUT", path, conversion, status=409)["error"]["code"] == "STOCK_CHANGED"
    commerce.call("POST", "admin/inventory/adjustments", dict(product_id=product, change=-3, kind="correction",
                  reason_code="count_error", expected_stock=3), key=str(uuid4()))
    conversion.update(expected_stock=0, variants=[dict(row, stock=0) for row in body["variants"]])
    data = commerce.call("PUT", path, conversion)["data"]
    assert data["variant_revision"] == 1
    assert commerce.call("DELETE", path, status=409)["error"]["code"] == "ARCHIVE_REQUIRED"
    commerce.activate()
    draft = quote(commerce, data, data["variants"])
    order = commerce.call("POST", "orders", {"quote_id": draft["id"]}, key=str(uuid4()), status=201)["data"]
    _, attempt = start(commerce, order)
    assert deliver(commerce, event(attempt, order["total"]))["data"]["outcome"] == "applied"
    assert commerce.value(Product, product, "stock") == 0
    assert [commerce.value(Variant, v["id"], "stock") for v in data["variants"]] == [0, 0]
    commerce.activate(commerce.admin)
    edit = dict(edit_body(conversion, data), supplier_available=False)
    unavailable = commerce.call("PUT", path, edit)["data"]
    assert not any(row["available"] for row in unavailable["variants"])
    assert not unavailable["display_price"]["available"]


def test_variant_price_change_invalidates_quote(commerce, selections):
    body, data = selections
    draft = quote(commerce, data, data["variants"][:1])
    commerce.activate(commerce.admin)
    edit = edit_body(body, data)
    edit["variants"][0]["price"] = 19000
    commerce.call("PUT", "admin/products/" + data["id"], edit)
    commerce.activate()
    result = commerce.call("POST", "orders", {"quote_id": draft["id"]}, key=str(uuid4()), status=409)
    assert result["error"]["code"] == "QUOTE_CHANGED"
