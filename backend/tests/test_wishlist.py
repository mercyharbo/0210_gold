from decimal import Decimal
from uuid import uuid4

from app.main import app
from app.modules.catalog.models.catalog import Product
from app.modules.catalog.models.variant import Variant
from app.modules.customers.schemas.account import Page, WishlistData


def test_saved_item_refresh_and_reservation(commerce):
    product = commerce.product(stock=1)
    path = f"account/wishlist/{product}"
    read = f"account/wishlist?product_id={product}"
    assert commerce.call("GET", read)["data"]["total"] == 0
    assert commerce.call("PUT", path)["message"] == "Product saved to your wishlist."
    assert commerce.call("PUT", path)["data"]["changed"] == 0
    commerce.edit(Product, product, price=Decimal("125000"))
    result = commerce.call("GET", read)
    assert result["message"] == "Wishlist loaded."
    item = result["data"]["items"][0]
    assert item["available"] and item["listed"] and item["display_price"]["amount"] == 125000
    order = commerce.order(product)
    assert not commerce.call("GET", read)["data"]["items"][0]["available"]
    commerce.call("POST", f"orders/{order['id']}/cancel")
    assert commerce.call("GET", read)["data"]["items"][0]["available"]
    commerce.activate(commerce.other)
    assert commerce.call("GET", read)["data"]["total"] == 0
    commerce.activate()
    commerce.edit(Product, product, status="draft", name="Private draft")
    item = commerce.call("GET", read)["data"]["items"][0]
    assert not item["listed"] and not item["available"] and not item["slug"]
    assert "Private draft" not in str(item) and item["display_price"]["amount"] is None
    assert commerce.call("DELETE", path)["message"] == "Product removed from your wishlist."


def test_variant_prices_follow_active_stock_and_supplier_availability(commerce):
    product = commerce.product(stock=2, variant_revision=1)
    first, second = str(uuid4()), str(uuid4())

    async def seed():
        async with commerce.factory() as session:
            for identifier, size, price in [(first, "s", 100000), (second, "m", 120000)]:
                session.add(Variant(id=identifier, product_id=product, sku=identifier, size=size, color="",
                                    price=price, stock=1, is_active=True, image_ids=[]))
            await session.commit()

    commerce.run(seed())
    commerce.edit(Product, product, pricing_type="starting_from")
    commerce.call("PUT", f"account/wishlist/{product}")

    def saved():
        return commerce.call("GET", f"account/wishlist?product_id={product}")["data"]["items"][0]

    assert saved()["starting_from"] and saved()["available_variants"] == 2
    quote = commerce.quote(product, variant_id=first)
    commerce.call("POST", "orders", {"quote_id": quote["id"]}, status=201, key=str(uuid4()))
    item = saved()
    assert item["available_variants"] == 1 and item["display_price"]["amount"] == 120000
    commerce.edit(Variant, second, is_active=False)
    assert not saved()["available"]
    supplier = commerce.product(stock=0, availability_mode="supplier", supplier_available=True)
    commerce.call("PUT", f"account/wishlist/{supplier}")
    page = commerce.call("GET", "account/wishlist?page_size=1")["data"]
    assert page["items"][0]["available"] and page["total"] == 2
    matches = commerce.call("GET", f"account/wishlist?product_id={product}&product_id={supplier}&product_id={uuid4()}")
    assert matches["data"]["total"] == 2
    commerce.edit(Product, supplier, supplier_available=False)
    assert not commerce.call("GET", "account/wishlist?page_size=1")["data"]["items"][0]["available"]


def test_wishlist_openapi():
    app.openapi()
    paths = app.openapi()["paths"]
    for method, message in [("get", "Wishlist loaded."), ("put", "Product saved to your wishlist."),
                            ("delete", "Product removed from your wishlist.")]:
        path = "/v1/account/wishlist" + ("" if method == "get" else "/{product_id}")
        operation = paths[path][method]
        assert operation["security"]
        example = operation["responses"]["200"]["content"]["application/json"]["example"]
        assert example["message"] == message
        if method == "get":
            Page[WishlistData].model_validate(example["data"])
        else:
            assert {"Origin", "X-CSRF-Token"} <= {field["name"] for field in operation["parameters"]}


def test_gold_wishlist_uses_current_selling_rates_and_orderable_weights(commerce):
    from app.modules.catalog.models.catalog import GoldOption, GoldRate

    product = commerce.product(stock=1, uses_gold_options=True)
    commerce.edit(Product, product, is_gold_karat_priced=True, pricing_type="starting_from")

    async def seed():
        async with commerce.factory() as session:
            session.add_all([
                GoldRate(karat="18k", basis="selling", rate=Decimal("100000")),
                GoldRate(karat="18k", basis="supplier", rate=Decimal("75000"), source_label="Private rate"),
                GoldOption(product_id=product, karat="18k", weight_grams=Decimal("1"), stock=0),
                GoldOption(product_id=product, karat="18k", weight_grams=Decimal("2.125"), stock=1),
            ])
            await session.commit()

    commerce.run(seed())
    commerce.call("PUT", f"account/wishlist/{product}")

    def saved():
        return commerce.call("GET", f"account/wishlist?product_id={product}")["data"]["items"][0]

    item = saved()
    assert item["available"] and item["display_price"]["amount"] == 212500
    assert "Private rate" not in str(item)
    commerce.edit(GoldRate, ("18k", "selling"), rate=Decimal("120000"))
    assert saved()["display_price"]["amount"] == 255000
    commerce.edit(GoldRate, ("18k", "selling"), expires_at=commerce.customer.created_at)
    item = saved()
    assert not item["available"] and item["display_price"]["amount"] is None
