from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock
import pytest
from sqlalchemy import select
from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption, Product
from app.modules.catalog.schemas.catalog import ProductBody
from app.modules.catalog.services.catalog_filters import available_stock_expression, display_price_expression
from app.modules.catalog.services.gold_options import read_options
from app.modules.checkout.docs.commerce_examples import SHIPPING
from app.modules.checkout.schemas.checkout import CartQuoteBody, LineData, QuoteBody, OrderBody
from app.modules.checkout.services.quotes import price_cart, create_quote
from app.modules.inventory.services import inventory
from app.modules.inventory.services.availability import preserve_availability
from app.modules.orders.models.commerce import Reservation
from app.modules.orders.services import orders
from app.modules.payments.models.payments import PaymentAttempt
from app.modules.payments.services import payment_effects
from gold_harness import fixture, FIRST, SECOND, PRODUCT, fixture_now, unpaid_order


@pytest.fixture
def supplier():
    engine, db, session, product = fixture()
    product.availability_mode, product.supplier_available, product.stock = "supplier", True, 0
    for option in db.query(GoldOption):
        option.stock = 0
    db.commit()
    yield db, session, product
    db.close()
    engine.dispose()


@pytest.mark.asyncio
async def test_supplier_quotes_and_multiple_orders_do_not_invent_or_consume_stock(supplier):
    db, session, product = supplier
    body = CartQuoteBody(items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 2}])
    for name in ("one", "two"):
        snapshot, quantities = await price_cart(session, body)
        assert snapshot["subtotal"] == "560000.00"
        assert LineData.model_validate(snapshot["items"][0]).availability_mode == "supplier"
        order = unpaid_order()
        order.id = name
        await inventory.reserve(session, order, quantities, {PRODUCT: product})
        db.flush()
        assert await inventory.consume_order(session, order, {PRODUCT: product})
        assert not await inventory.consume_order(session, order, {PRODUCT: product})
    assert product.stock == 0 and db.get(GoldOption, FIRST).stock == 0
    assert all(row.status == "consumed" and row.availability_mode == "supplier" for row in db.query(Reservation))
    choices = await read_options(session, [PRODUCT])
    assert choices[0].available_stock == 0 and choices[0].supplier_available
    assert db.scalar(select(available_stock_expression()).where(Product.id == PRODUCT)) == 1
    assert db.scalar(select(display_price_expression()).where(Product.id == PRODUCT)) == 280000


@pytest.mark.asyncio
async def test_supplier_disabled_or_retired_selection_blocks_new_purchase(supplier):
    db, session, product = supplier
    body = CartQuoteBody(items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 1}])
    product.supplier_available = False
    with pytest.raises(AppError) as error:
        await price_cart(session, body)
    assert error.value.code == "SUPPLIER_UNAVAILABLE"
    assert db.scalar(select(available_stock_expression()).where(Product.id == PRODUCT)) == 0
    product.supplier_available = True
    db.get(GoldOption, FIRST).is_active = False
    with pytest.raises(AppError) as error:
        await price_cart(session, body)
    assert error.value.code == "GOLD_OPTION_REQUIRED"


@pytest.mark.asyncio
async def test_supplier_flag_changes_do_not_rewrite_existing_payment_hold(supplier):
    db, session, product = supplier
    order = unpaid_order()
    product.stock = db.get(GoldOption, FIRST).stock = 4
    await inventory.reserve(session, order, {(PRODUCT, FIRST): 1}, {PRODUCT: product})
    db.flush()
    choices = await read_options(session, [PRODUCT])
    assert next(row for row in choices if row.id == FIRST).available_stock == 4
    product.supplier_available = False
    assert await inventory.consume_order(session, order, {PRODUCT: product})
    assert product.stock == 4 and db.get(GoldOption, FIRST).stock == 4


@pytest.mark.asyncio
async def test_expired_supplier_payment_requires_review_not_fulfilment(supplier):
    db, session, product = supplier
    order = unpaid_order()
    order.expires_at = fixture_now() - timedelta(seconds=1)
    await inventory.reserve(session, order, {(PRODUCT, FIRST): 1}, {PRODUCT: product})
    db.flush()
    assert not await inventory.consume_order(session, order, {PRODUCT: product})
    await inventory.release_order(session, order.id)
    assert db.query(Reservation).one().status == "released"


@pytest.mark.asyncio
async def test_omitted_source_fields_preserved_and_live_holds_block_mode_switch(supplier):
    db, session, product = supplier
    values = dict(name="Bracelet", slug="bracelet", category_id=product.category_id,
                  description="Bracelet", price="100", stock=0)
    body = ProductBody(**values)
    await preserve_availability(session, body, product)
    assert body.availability_mode == "supplier" and body.supplier_available
    await inventory.reserve(session, unpaid_order(), {(PRODUCT, FIRST): 1}, {PRODUCT: product})
    db.flush()
    with pytest.raises(AppError) as error:
        await preserve_availability(session, ProductBody(**values, availability_mode="owned_stock"), product)
    assert error.value.code == "STOCK_RESERVED"


@pytest.mark.asyncio
async def test_mixed_owned_and_supplier_payment_consumes_only_owned_pieces(supplier):
    db, session, product = supplier
    owned = Product(id="owned", name="Owned", slug="owned", category_id=product.category_id,
                    pricing_type="fixed", price=Decimal(100), description="Owned", stock=2)
    db.add(owned)
    db.flush()
    order = unpaid_order()
    products = {PRODUCT: product, owned.id: owned}
    await inventory.reserve(session, order, {(PRODUCT, SECOND): 3, owned.id: 2}, products)
    db.flush()
    assert await inventory.consume_order(session, order, products)
    assert owned.stock == 0 and product.stock == 0 and db.get(GoldOption, SECOND).stock == 0


@pytest.mark.asyncio
async def test_new_orders_await_acceptance_and_retries_preserve_purchase_snapshot(supplier, monkeypatch):
    db, session, product = supplier
    monkeypatch.setattr(orders, "advisory", AsyncMock())
    customer = SimpleNamespace(id="customer", email="ada@example.test")
    quote = await create_quote(session, customer.id, QuoteBody(
        items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 1}], shipping=SHIPPING))
    body = OrderBody(quote_id=quote.id)
    order = await orders.create_order(session, customer, body, "original-key")
    assert order.acceptance_status == "pending" and order.status == "awaiting_payment"
    assert order.items[0].availability_mode == "supplier"
    product.supplier_available = False
    repeated = await orders.create_order(session, customer, body, "original-key")
    assert repeated.id == order.id and repeated.total == order.total
    assert repeated.items[0].availability_mode == "supplier"
    assert db.query(Reservation).count() == 1


@pytest.mark.asyncio
async def test_verified_payment_effects_keep_supplier_order_pending_acceptance(supplier, monkeypatch):
    db, session, product = supplier
    monkeypatch.setattr(orders, "advisory", AsyncMock())
    monkeypatch.setattr(payment_effects, "advisory", AsyncMock())
    customer = SimpleNamespace(id="customer", email="ada@example.test")
    quote = await create_quote(session, customer.id, QuoteBody(
        items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 1}], shipping=SHIPPING))
    data = await orders.create_order(session, customer, OrderBody(quote_id=quote.id), "payment-fixture")
    attempt = PaymentAttempt(order_id=data.id, request_key="attempt-key", status="pending", checkout_id="checkout",
                             provider_request={}, expires_at=fixture_now() + timedelta(minutes=20))
    db.add(attempt)
    db.flush()
    payload = {"checkout_id": "checkout", "reference": attempt.id, "charge_id": "charge", "amount": str(data.total),
               "currency": "NGN", "status": "SUCCEEDED", "fee_bearer": "merchant"}
    assert await payment_effects._apply_event(session, attempt.id, "collection.succeeded", payload) == "applied"
    result = await orders.order_data(session, await session.get(orders.Order, data.id))
    assert result.status == "paid" and result.acceptance_status == "pending"
    assert await payment_effects._apply_event(session, attempt.id, "collection.succeeded", payload) == "duplicate"
    assert product.stock == 0 and db.get(GoldOption, FIRST).stock == 0
