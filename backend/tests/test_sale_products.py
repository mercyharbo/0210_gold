"""Seller-only product selection against a disposable catalogue and the HTTP contract."""
from datetime import timedelta
from decimal import Decimal
from uuid import uuid4

import httpx
import pytest
from sqlalchemy import event

from app.db.session import get_db_session
from app.main import create_app
from app.modules.catalog.models.catalog import Category, GoldOption, GoldRate, Product, ProductOption
from app.modules.catalog.models.variant import Variant
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.inventory.schemas.sale_products import SaleProductFilters, SaleProductPage
from app.modules.inventory.services.sale_products import sale_products
from app.modules.media.models.media import Media, MediaLink
from app.modules.orders.models.commerce import Reservation
from app.schemas.envelope import ApiFailure, ApiSuccess
from gold_harness import CATEGORY, FIRST, fixture_now, PRODUCT, fixture

PATH = "/v1/admin/inventory/sale-products"


def attach_image(db, identifier):
    image = Media(object_key=identifier + ".jpg", owner_id="fixture", kind="products",
                  content_type="image/jpeg", size=100, complete=True)
    db.add(image)
    db.flush()
    db.add(MediaLink(product_id=identifier, media_id=image.id, alt="Gold jewellery"))


def shared(db, name="Necklace", **fields):
    item = Product(name=name, slug=name.lower().replace(" ", "-"), category_id=CATEGORY,
                   price=Decimal(10000), stock=6, status="active", description="Example", pricing_type="fixed", **fields)
    db.add(item)
    db.flush()
    attach_image(db, item.id)
    return item


@pytest.fixture
def catalog(monkeypatch):
    engine, db, session, bracelet = fixture()
    monkeypatch.setattr("app.modules.catalog.services.catalog_page.public_url", lambda key: f"https://example.org/{key}")
    bracelet.sku = "0210-BR-0001"
    attach_image(db, PRODUCT)
    db.commit()
    try:
        yield db, session, bracelet
    finally:
        db.close()
        engine.dispose()


async def test_published_selection_filters_precede_pagination(catalog):
    db, session, _ = catalog
    shared(db, "Chain")
    shared(db, "Draft").status = "draft"
    shared(db, "Archive").status = "archived"
    hidden = shared(db, "Hidden")
    db.add(Category(id="hidden", name="Hidden", slug="hidden", category_type="Gold", is_active=False))
    hidden.category_id = "hidden"
    db.commit()

    async def lookup(**filters):
        return await sale_products(session, SaleProductFilters(**filters))

    result = await lookup(page_size=1, page=2)
    assert result.total == 2 and [row.name for row in result.items] == ["Chain"]
    assert (await lookup(page_size=1, page=3)).items == []
    assert (await lookup(q="  bR-0001 ", product_id=PRODUCT)).items[0].id == PRODUCT
    assert (await lookup(q="ChAin", product_id=PRODUCT)).total == 0
    assert (await lookup(product_id=hidden.id)).total == 0
    for literal in ("%", "_", "\\", "draft", "archive"):
        assert (await lookup(q=literal)).total == 0


async def test_shared_availability_and_gold_selling_prices_exclude_private_rates(catalog):
    db, session, bracelet = catalog
    item = shared(db)
    db.add(ProductOption(product_id=item.id, kind="sizes", value="one size", position=0))
    db.add(ProductOption(product_id=item.id, kind="colors", value="gold", position=0))
    for status, minutes in [("held", 30), ("held", -20), ("released", 30)]:
        db.add(Reservation(order_id=str(uuid4()), product_id=item.id, quantity=2,
                           status=status, expires_at=fixture_now() + timedelta(minutes=minutes)))
    db.add(Reservation(order_id="gold", product_id=PRODUCT, gold_option_id=FIRST,
                       quantity=1, status="held", expires_at=fixture_now() + timedelta(minutes=30)))
    db.add(GoldRate(karat="18k", basis="supplier", rate=82347, source_label="Private supplier"))
    db.commit()
    page = await sale_products(session, SaleProductFilters())
    gold, necklace = page.items
    assert necklace.available_stock == 4 and necklace.sizes == ["one size"] and necklace.colors == ["gold"]
    assert gold.available_stock == 3 and gold.gold_options[0].available_stock == 2
    assert gold.display_price.amount == 280000 and gold.images[0].alt == "Gold jewellery"
    assert "82347" not in page.model_dump_json() and "Private supplier" not in page.model_dump_json()

    bracelet.availability_mode = "supplier"
    db.get(GoldOption, FIRST).is_active = False
    db.commit()
    choice, = (await sale_products(session, SaleProductFilters(product_id=PRODUCT))).items
    assert not choice.supplier_available and choice.available_stock is None and choice.stock == 0
    assert len(choice.gold_options) == 1 and choice.gold_options[0].available_stock == 0
    assert choice.gold_options[0].stock == 0


async def test_active_variant_sku_returns_siblings_and_queries_are_batched(catalog):
    db, session, _ = catalog
    item = shared(db, "Tee", sku="0210-TS-0001", variant_revision=1)
    for index, size in enumerate(("m", "l", "s"), 1):
        row = Variant(id=str(uuid4()), product_id=item.id, sku=f"{item.sku}-0{index}", size=size, color="",
                      price=5000, stock=3, image_ids=[], is_active=index != 3)
        db.add(row)
        if index == 1:
            db.add(Reservation(order_id="tee", product_id=item.id, variant_id=row.id, quantity=2,
                               status="held", expires_at=fixture_now() + timedelta(minutes=30)))
    shared(db)
    db.commit()
    result, = (await sale_products(session, SaleProductFilters(q="ts-0001-01"))).items
    assert [row.available_stock for row in result.variants] == [1, 3] and result.available_stock == 4
    assert (await sale_products(session, SaleProductFilters(q="TS-0001-03"))).total == 0
    reads = []

    @event.listens_for(db.get_bind(), "before_cursor_execute")
    def count(_connection, _cursor, statement, *_args):
        if statement.startswith("SELECT"):
            reads.append(statement)

    await sale_products(session, SaleProductFilters())
    baseline = len(reads)
    for index in range(10):
        shared(db, f"Chain {index}")
    db.commit()
    reads.clear()
    assert len((await sale_products(session, SaleProductFilters())).items) == 13
    assert len(reads) == baseline


async def test_seller_only_http_and_openapi(catalog):
    _, session, _ = catalog
    app = create_app()
    app.dependency_overrides[get_db_session] = lambda: session
    granted = {"inventory.view", "products.view"}
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.get(PATH)).status_code == 401
        app.dependency_overrides[current_profile] = lambda: Profile(id="staff", role="admin")
        app.dependency_overrides[admin_permissions] = lambda: frozenset(granted)
        assert (await client.get(PATH)).status_code == 403
        granted.clear()
        granted.add("inventory.record_sales")
        for params in ({"q": "\x00"}, {"q": "x" * 101}, {"page": 0}, {"page_size": 101}, {"product_id": "bad"}):
            assert (await client.get(PATH, params=params)).status_code == 422
        response = await client.get(PATH, params={"product_id": PRODUCT, "q": "bracelet"})
        assert response.status_code == 200 and "no-store" in response.headers["cache-control"]
        assert response.json()["data"]["items"][0]["sku"] == "0210-BR-0001"
    operation = app.openapi()["paths"][PATH]["get"]
    assert operation["operationId"] == "listSaleProducts"
    assert operation["x-required-permissions"] == ["inventory.record_sales"]
    assert operation["security"] == [{"HTTPBearer": []}, {"BackendSession": []}]
    assert {p["name"] for p in operation["parameters"]} == set(SaleProductFilters.model_fields)
    for code, spec in operation["responses"].items():
        model = ApiSuccess[SaleProductPage] if code == "200" else ApiFailure
        payload = spec["content"]["application/json"]["example"]
        assert model.model_validate(payload).status == int(code)
    assert response.json()["message"] == operation["responses"]["200"]["description"]
