from decimal import Decimal

import pytest
from httpx import ASGITransport, AsyncClient

from app.db.session import get_db_session
from app.main import app
from app.modules.catalog.models.catalog import GoldOption
from app.modules.checkout.routes import commerce
from gold_harness import FIRST, PRODUCT, SECOND, fixture


@pytest.mark.asyncio
async def test_bag_conflict_examples_match_actual_rows(monkeypatch):
    engine, db, session, product = fixture()
    monkeypatch.setitem(app.dependency_overrides, get_db_session, lambda: session)
    monkeypatch.setattr(commerce, "validate_csrf", lambda request: None)
    path = "/v1/cart/quote"
    examples = app.openapi()["paths"][path]["post"]["responses"]["409"]["content"]["application/json"]["examples"]
    try:
        row = db.get(GoldOption, FIRST)
        row.weight_grams, row.max_weight_grams = Decimal(1), 20
        db.commit()
        items = [{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 2, "weight_grams": grams}
                 for grams in ("1.125", "2.25")]
        items.append({"product_id": PRODUCT, "gold_option_id": SECOND, "quantity": 1})
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post(path, json={"items": items})
            assert response.status_code == 409
            assert response.json() == examples["INSUFFICIENT_STOCK"]["value"]
            items[0]["quantity"] = 1
            assert (await client.post(path, json={"items": items})).status_code == 200
            product.availability_mode, product.supplier_available = "supplier", False
            db.commit()
            response = await client.post(path, json={"items": items[:1]})
            assert response.status_code == 409
            assert response.json() == examples["SUPPLIER_UNAVAILABLE"]["value"]
    finally:
        db.close()
        engine.dispose()
