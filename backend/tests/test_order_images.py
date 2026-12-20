from copy import deepcopy
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db.base import Base
from app.modules.media.models.media import Media, MediaLink
from app.modules.orders.services import order_images
from app.modules.orders.services.orders import order_data
from app.modules.checkout.docs.commerce_examples import ORDER


@pytest.mark.asyncio
async def test_thumbnail_query_is_batched_stable_complete_and_preserves_snapshots(monkeypatch):
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as database:
        for identifier, product, position, complete, kind in [
            ("z", "product", 0, True, "product"), ("a", "product", 0, True, "product"),
            ("later", "product", 1, True, "product"), ("incomplete", "missing", 0, False, "product"),
            ("category", "missing", 0, True, "category"), ("other", "other", 0, True, "product")]:
            database.add(Media(id=identifier, object_key=f"{identifier}.webp", kind=kind, complete=complete,
                               content_type="image/webp", size=100, owner_id="fixture"))
            database.add(MediaLink(id=identifier, media_id=identifier, product_id=product, position=position, alt=f"Alt {identifier}"))
        database.flush()
        session = SimpleNamespace(execute=AsyncMock(side_effect=lambda query: database.execute(query)))
        monkeypatch.setattr(order_images, "public_url", lambda key: f"https://images.example.test/{key}")
        snapshot = {"product_id": "historical", "name": "Saved name", "quantity": 3, "unit_price": "7.01", "line_total": "21.03"}
        before = deepcopy(snapshot)
        items = [SimpleNamespace(product_id=identifier, snapshot=snapshot) for identifier in ["product", "product", "missing", None]]
        result = await order_images.admin_item_images(session, items)
        session.execute.assert_awaited_once()
        assert result[0]["image_url"].endswith("/a.webp")
        assert result[0]["image_alt"] == "Alt a" and result[1] == result[0]
        assert result[2]["image_url"] is None and result[3]["image_url"] is None
        assert snapshot == before
        for row in result:
            assert {key: row[key] for key in before} == before
    engine.dispose()


@pytest.mark.asyncio
async def test_no_lookup_for_empty_or_deleted_products():
    session = SimpleNamespace(execute=AsyncMock())
    assert await order_images.admin_item_images(session, []) == []
    result = await order_images.admin_item_images(session, [SimpleNamespace(product_id=None, snapshot={"name": "Deleted product"})])
    assert result[0] == {"name": "Deleted product", "image_url": None, "image_alt": None}
    session.execute.assert_not_awaited()


@pytest.mark.asyncio
async def test_unconfigured_storage_yields_missing_thumbnail_not_a_broken_order(monkeypatch):
    session = SimpleNamespace(execute=AsyncMock(return_value=SimpleNamespace(all=lambda: [
        (SimpleNamespace(product_id="product", alt="Pendant"), SimpleNamespace(object_key="image.webp"))])))
    monkeypatch.setattr(order_images, "public_url", lambda _: "/catalog-images/image.webp")
    result = await order_images.admin_item_images(session, [SimpleNamespace(product_id="product", snapshot={"name": "Pendant"})])
    assert result[0]["image_url"] is None and result[0]["image_alt"] is None


@pytest.mark.asyncio
async def test_only_admin_response_enriches_items_and_keeps_purchased_values(monkeypatch):
    snapshot = deepcopy(ORDER["items"][0])
    item = SimpleNamespace(product_id=snapshot["product_id"], snapshot=snapshot)
    row = SimpleNamespace(**ORDER, customer_id=None, customer_email="fixture@example.test")
    results = lambda values: SimpleNamespace(all=lambda: values)
    session = SimpleNamespace(scalar=AsyncMock(return_value=None), scalars=AsyncMock(side_effect=[results([]), results([item]), results([]), results([])]),
                              execute=AsyncMock(return_value=results([
                                  (SimpleNamespace(product_id=item.product_id, alt="Current image"), SimpleNamespace(object_key="current.webp"))])))
    monkeypatch.setattr(order_images, "public_url", lambda _: "https://images.example.test/current.webp")
    admin = await order_data(session, row, admin=True)
    assert admin.items[0].image_url == "https://images.example.test/current.webp"
    assert str(admin.items[0].line_total) == snapshot["line_total"]
    assert item.snapshot == snapshot
    session.execute.reset_mock()
    session.scalars.side_effect = [results([]), results([item]), results([])]
    customer = await order_data(session, row)
    assert "image_url" not in customer.items[0].model_dump()
    session.execute.assert_not_awaited()
