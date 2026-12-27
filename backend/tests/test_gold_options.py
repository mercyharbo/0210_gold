from decimal import Decimal
import asyncio
from datetime import timedelta
from types import SimpleNamespace
import pytest
from pydantic import ValidationError
from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption
from app.modules.orders.models.commerce import Reservation
from app.modules.catalog.schemas.catalog import ProductBody
from app.modules.checkout.schemas.checkout import CartQuoteBody
from app.modules.inventory.services import inventory
from app.modules.checkout.services import quotes
from app.modules.catalog.services.gold_options import read_options, save_options
from app.modules.pricing.services.pricing import calculate_price
from app.modules.catalog.services.catalog_filters import display_price_expression
from sqlalchemy import select
from gold_harness import fixture, PRODUCT, FIRST, SECOND, NOW, unpaid_order


@pytest.fixture
def gold():
    engine, db, session, product = fixture()
    yield db, session, product
    db.close()
    engine.dispose()


@pytest.mark.asyncio
async def test_weights_carat_rates_snapshots_and_inventory_are_authoritative(gold):
    db, session, product = gold
    body = CartQuoteBody(items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 2},
                                {"product_id": PRODUCT, "gold_option_id": SECOND, "karat": "22k", "quantity": 1}])
    snapshot, quantities = await quotes.price_cart(session, body)
    assert snapshot["subtotal"] == "1120000.00"
    assert snapshot["items"][0]["unit_price"] == "280000.00"
    assert snapshot["items"][1]["weight_grams"] == "3.500"
    assert snapshot["items"][0]["karat"] == "18k"
    assert quantities == {(PRODUCT, FIRST): 2, (PRODUCT, SECOND): 1}
    order = unpaid_order()
    await inventory.reserve(session, order, quantities, {PRODUCT: product})
    db.flush()
    assert {row.id: row.available_stock for row in await read_options(session, [PRODUCT])} == {FIRST: 1, SECOND: 0}
    assert await inventory.consume_order(session, order, {PRODUCT: product})
    assert product.stock == 1 and db.get(GoldOption, FIRST).stock == 1 and db.get(GoldOption, SECOND).stock == 0
    assert not await inventory.consume_order(session, order, {PRODUCT: product})


@pytest.mark.asyncio
async def test_unavailable_missing_mismatched_and_overstock_selections_reject(gold):
    _, session, _ = gold
    for change in [{}, {"gold_option_id": SECOND, "karat": "18k"}, {"gold_option_id": FIRST, "quantity": 4}]:
        with pytest.raises(AppError):
            await quotes.price_cart(session, CartQuoteBody(items=[{"product_id": PRODUCT, "quantity": 1, **change}]))


@pytest.mark.asyncio
async def test_display_and_sql_filters_use_lowest_purchasable_option(gold):
    db, session, product = gold
    db.get(GoldOption, FIRST).stock = 0
    choices = await read_options(session, [PRODUCT])
    price = calculate_price(product, {"18k": Decimal("140000"), "22k": Decimal("160000")}, ["18k", "22k"], gold_options=choices)
    assert price.amount == 560000
    assert db.scalar(select(display_price_expression()).where(type(product).id == PRODUCT)) == 560000


@pytest.mark.asyncio
async def test_held_options_cannot_be_removed_reduced_or_changed(gold):
    db, session, product = gold
    await inventory.reserve(session, unpaid_order(), {(PRODUCT, FIRST): 2}, {PRODUCT: product})
    db.flush()
    original = {"id": FIRST, "karat": "18k", "weight_grams": Decimal("2"), "stock": 3, "expected_stock": 3}
    for rows in [[], [{**original, "stock": 1}], [{**original, "weight_grams": Decimal("3")}]]:
        body = SimpleNamespace(uses_gold_options=True, gold_options=[SimpleNamespace(**row) for row in rows])
        with pytest.raises(AppError):
            await save_options(session, product, body, previous_mode=True)


@pytest.mark.asyncio
async def test_conversion_waits_for_legacy_holds_and_no_stock_is_duplicated(gold):
    db, session, product = gold
    db.add(Reservation(order_id="old", product_id=PRODUCT, gold_option_id=None, quantity=1, status="held", expires_at=unpaid_order().expires_at))
    db.flush()
    body = SimpleNamespace(uses_gold_options=True, gold_options=[])
    with pytest.raises(AppError, match="existing order holds"):
        await save_options(session, product, body, previous_mode=False)
    assert db.query(GoldOption).count() == 2


def test_body_derives_stock_and_carats_and_rejects_duplicate_weights():
    values = dict(name="Bracelet", slug="bracelet", category_id=PRODUCT, description="Bracelet",
        is_gold_karat_priced=True, uses_gold_options=True, stock=999, making_charge="5000",
        gold_options=[{"karat": "18k", "weight_grams": "2.125", "stock": 3}])
    with pytest.raises(ValidationError):
        ProductBody(**values)
    values["making_charge"] = "0"
    body = ProductBody(**values)
    assert body.stock == 3 and body.gold_karats == ["18k"] and body.making_charge == 0 and body.gold_weight_grams is None
    with pytest.raises(ValidationError):
        ProductBody(**(values | {"gold_options": values["gold_options"] * 2}))
    for weight in ["0", "-1", "2.1234", "NaN"]:
        with pytest.raises(ValidationError):
            ProductBody(**(values | {"gold_options": [{"karat": "18k", "weight_grams": weight, "stock": 1}]}))


@pytest.mark.asyncio
async def test_competing_orders_do_not_overreserve_under_mock_parent_lock(gold):
    db, session, product = gold
    parent_lock = asyncio.Lock()
    outcomes = []

    async def contender(identifier):
        # Emulates the transaction lock: actual PostgreSQL concurrency remains separate.
        async with parent_lock:
            products = await inventory.lock_products(session, [PRODUCT])
            body = CartQuoteBody(items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 2}])
            try:
                _, quantities = await quotes.price_cart(session, body, products)
                await asyncio.sleep(0)
                order = unpaid_order()
                order.id = identifier
                await inventory.reserve(session, order, quantities, products)
                db.flush()
                outcomes.append("reserved")
            except AppError as error:
                outcomes.append(error.code)

    await asyncio.gather(contender("first"), contender("second"))
    assert sorted(outcomes) == ["INSUFFICIENT_STOCK", "reserved"]
    assert db.query(Reservation).count() == 1 and product.stock == 4


@pytest.mark.asyncio
async def test_expired_holds_do_not_reduce_available_stock_or_consume_pieces(gold):
    db, session, product = gold
    order = unpaid_order()
    db.add(Reservation(order_id=order.id, product_id=PRODUCT, gold_option_id=FIRST, quantity=2,
                       status="held", expires_at=NOW - timedelta(seconds=1)))
    db.flush()
    assert next(row for row in await read_options(session, [PRODUCT]) if row.id == FIRST).available_stock == 3
    assert not await inventory.consume_order(session, order, {PRODUCT: product})
    assert product.stock == 4
    await inventory.release_expired(session, [PRODUCT])
    assert db.query(Reservation).one().status == "released"
