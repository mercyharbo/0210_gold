from datetime import timedelta
from decimal import Decimal
from unittest.mock import AsyncMock
import pytest
from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldRate
from app.modules.orders.models.commerce import Order, Quote
from app.modules.checkout.schemas.checkout import QuoteBody, OrderBody
from app.modules.orders.services import orders
from app.modules.checkout.services import quotes
from app.modules.checkout.services.checkout_owner import CheckoutOwner
from gold_harness import fixture, PRODUCT, FIRST, NOW


@pytest.mark.asyncio
async def test_rate_changes_require_a_new_quote_and_do_not_rewrite_created_orders(monkeypatch):
    engine, db, session, _ = fixture()
    monkeypatch.setattr(orders, "advisory", AsyncMock())
    owner = CheckoutOwner("account", None, "fixture@example.test")
    body = QuoteBody(items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 1}], shipping={
        "name": "Fixture Recipient", "phone": "08012345678", "address": "12 Example Road",
        "country": "Nigeria", "state": "Lagos", "local_area": "Ikeja"})
    first = await quotes.create_quote(session, owner, body)
    original = db.get(Quote, first.id).snapshot.copy()
    db.get(GoldRate, ("18k", "selling")).rate = Decimal("150000")
    db.flush()
    with pytest.raises(AppError) as failure:
        await orders.create_order(session, owner, OrderBody(quote_id=first.id), "first-key")
    assert failure.value.code == "QUOTE_CHANGED" and db.query(Order).count() == 0
    assert db.get(Quote, first.id).snapshot == original
    current = await quotes.create_quote(session, owner, body)
    created = await orders.create_order(session, owner, OrderBody(quote_id=current.id), "second-key")
    assert created.total == Decimal("300000.00")
    db.get(GoldRate, ("18k", "selling")).rate = Decimal("160000")
    db.flush()
    repeated = await orders.create_order(session, owner, OrderBody(quote_id=current.id), "second-key")
    assert repeated.id == created.id and repeated.total == Decimal("300000.00")
    expired = await quotes.create_quote(session, owner, body)
    db.get(Quote, expired.id).expires_at = NOW - timedelta(seconds=1)
    with pytest.raises(AppError) as failure:
        await orders.create_order(session, owner, OrderBody(quote_id=expired.id), "expired-key")
    assert failure.value.code == "QUOTE_EXPIRED"
    db.close()
    engine.dispose()
