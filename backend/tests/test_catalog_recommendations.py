from datetime import timedelta
from decimal import Decimal

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event

from app.db.session import get_db_session
from app.main import app
from app.modules.catalog.models.catalog import Category, Product
from app.modules.catalog.models.content import RelatedProduct
from app.modules.catalog.services.recommendations import recommendations
from app.modules.media.models.media import Media, MediaLink
from app.modules.orders.models.commerce import Reservation
from app.modules.orders.services.commerce_common import now
from gold_harness import CATEGORY, PRODUCT, fixture


@pytest.fixture
def database(monkeypatch):
    engine, db, session, source = fixture()
    source.audiences = ["women"]
    source.product_type = "jewellery"
    monkeypatch.setattr("app.modules.catalog.services.catalog_page.public_url", lambda key: "https://storage.example.test/" + key)
    image = Media(object_key="fixture.png", kind="product", content_type="image/png", size=1, owner_id="fixture", complete=True)
    db.add(image)
    db.flush()

    def add(slug, **changes):
        values = dict(name=slug, slug=slug, category_id=CATEGORY, pricing_type="fixed", price=Decimal(100),
                      stock=1, status="active", description="Fixture", product_type="jewellery", audiences=["women"])
        row = Product(**(values | changes))
        db.add(row)
        db.flush()
        db.add(MediaLink(media_id=image.id, product_id=row.id, alt="Fixture product", position=0))
        return row

    yield db, session, source, add, engine
    db.close()
    engine.dispose()


@pytest.mark.asyncio
async def test_curated_first_no_hidden_unavailable_held_or_incompatible_products(database):
    db, session, source, add, engine = database
    curated = add("curated")
    fallback = add("fallback")
    draft = add("draft", status="draft")
    archived = add("archived", status="archived")
    sold = add("sold", stock=0)
    held = add("held")
    children = add("children", audiences=["children"])
    unpriced = add("unpriced", pricing_type="price_on_request", price=None)
    hidden_category = Category(name="Hidden", slug="hidden", category_type="Gold", is_active=False)
    db.add(hidden_category)
    db.flush()
    hidden = add("hidden", category_id=hidden_category.id)
    db.add(Reservation(order_id="fixture-order", product_id=held.id, quantity=1,
                       status="held", expires_at=now() + timedelta(minutes=10)))
    for index, row in enumerate([draft, sold, children, hidden, curated, archived, unpriced]):
        db.add(RelatedProduct(product_id=PRODUCT, related_product_id=row.id, position=index))
    db.commit()
    queries = []
    event.listen(engine, "before_cursor_execute", lambda *args: queries.append(args[2]))
    result = await recommendations(session, source, 8)
    assert [row.id for row in result] == [curated.id, fallback.id]
    assert len(queries) <= 10
    assert all(row.related_product_ids == [] for row in result)
    assert [row.id for row in await recommendations(session, source, 1)] == [curated.id]


@pytest.mark.asyncio
async def test_public_endpoint_rejects_hidden_source_and_invalid_limits(database):
    db, session, source, add, _ = database
    target = add("target")
    db.commit()

    async def database_dependency():
        yield session

    previous = app.dependency_overrides.copy()
    app.dependency_overrides[get_db_session] = database_dependency
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get(f"/v1/catalog/products/{source.slug}/recommendations")
            assert response.status_code == 200
            assert response.json()["message"] == "Product suggestions retrieved successfully."
            assert response.json()["data"][0]["id"] == target.id
            assert (await client.get(f"/v1/catalog/products/{source.slug}/recommendations?limit=13")).status_code == 422
            source.status = "draft"
            db.commit()
            response = await client.get(f"/v1/catalog/products/{source.slug}/recommendations")
            assert response.status_code == 404 and response.json()["error"]["code"] == "NOT_FOUND"
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
