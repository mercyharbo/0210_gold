from decimal import Decimal
from unittest.mock import AsyncMock
import pytest
from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption, GoldRate
from app.modules.orders.models.commerce import Order, Quote
from app.modules.checkout.schemas.checkout import QuoteBody, OrderBody
from app.modules.orders.services import orders
from app.modules.checkout.services import quotes
from app.modules.checkout.services.checkout_owner import CheckoutOwner
from gold_harness import fixture, PRODUCT, FIRST


@pytest.mark.asyncio
async def test_range_quotes_reprice_before_order_and_preserve_created_order_on_retry(monkeypatch):
    engine, db, session, _ = fixture()
    row = db.get(GoldOption, FIRST)
    row.weight_grams, row.max_weight_grams = Decimal(1), 20
    db.commit()
    monkeypatch.setattr(orders, "advisory", AsyncMock())
    owner = CheckoutOwner("account", None, "fixture@example.test")
    body = QuoteBody(items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "weight_grams": 5, "quantity": 1}],
        shipping={"name": "Fixture Recipient", "phone": "08012345678", "address": "12 Example Road",
                  "country": "Nigeria", "state": "Lagos", "local_area": "Ikeja"})
    original = await quotes.create_quote(session, owner, body)
    assert original.items[0].weight_grams == 5 and original.total == Decimal("700000.00")
    db.get(GoldRate, ("18k", "selling")).rate = Decimal(150000)
    db.flush()
    with pytest.raises(AppError) as failure:
        await orders.create_order(session, owner, OrderBody(quote_id=original.id), "old-range-key")
    assert failure.value.code == "QUOTE_CHANGED" and db.query(Order).count() == 0
    assert db.get(Quote, original.id).snapshot["total"] == "700000.00"
    current = await quotes.create_quote(session, owner, body)
    saved = await orders.create_order(session, owner, OrderBody(quote_id=current.id), "accepted-range-key")
    db.get(GoldRate, ("18k", "selling")).rate = Decimal(160000)
    db.flush()
    replay = await orders.create_order(session, owner, OrderBody(quote_id=current.id), "accepted-range-key")
    assert replay.id == saved.id and replay.total == Decimal("750000.00")
    assert replay.items[0].weight_grams == 5
    db.close()
    engine.dispose()
