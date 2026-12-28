from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock
import pytest
from pydantic import ValidationError
from sqlalchemy import select
from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption
from app.modules.orders.models.commerce import Reservation
from app.modules.catalog.schemas.catalog import ProductBody
from app.modules.checkout.schemas.checkout import CartQuoteBody
from app.modules.catalog.services import catalog
from app.modules.catalog.services import catalog_publication
from app.modules.inventory.services import inventory
from app.modules.checkout.services import quotes
from app.modules.catalog.services.catalog_filters import display_price_expression
from app.modules.catalog.services.gold_options import read_options, save_options
from app.modules.pricing.services.pricing import calculate_price
from gold_harness import fixture, PRODUCT, FIRST, SECOND, CATEGORY, unpaid_order


@pytest.fixture
def ranges():
    engine, db, session, product = fixture()
    for identifier, maximum in [(FIRST, 20), (SECOND, 10)]:
        row = db.get(GoldOption, identifier)
        row.weight_grams, row.max_weight_grams = Decimal(1), maximum
    db.commit()
    yield db, session, product
    db.close()
    engine.dispose()


def line(weight, quantity=1):
    return {"product_id": PRODUCT, "gold_option_id": FIRST, "weight_grams": weight, "quantity": quantity}


@pytest.mark.asyncio
async def test_different_weights_share_piece_stock_and_saved_prices(ranges):
    db, session, product = ranges
    snapshot, quantities = await quotes.price_cart(session, CartQuoteBody(items=[line(5), line(20)]))
    assert quantities == {(PRODUCT, FIRST): 2}
    assert snapshot["subtotal"] == "3500000.00"
    assert [row["weight_grams"] for row in snapshot["items"]] == ["5", "20"]
    assert [row["unit_price"] for row in snapshot["items"]] == ["700000.00", "2800000.00"]
    order = unpaid_order()
    await inventory.reserve(session, order, quantities, {PRODUCT: product})
    db.flush()
    assert db.query(Reservation).count() == 1
    assert next(row for row in await read_options(session, [PRODUCT]) if row.id == FIRST).available_stock == 1
    assert await inventory.consume_order(session, order, {PRODUCT: product})
    assert db.get(GoldOption, FIRST).stock == 1 and product.stock == 2
    assert not await inventory.consume_order(session, order, {PRODUCT: product})


@pytest.mark.asyncio
async def test_range_limits_missing_weights_and_aggregate_overstock(ranges):
    _, session, _ = ranges
    for value in [0, -1, "1.0001", True, "invalid", 1000000000]:
        with pytest.raises(ValidationError):
            CartQuoteBody(items=[line(value)])
    for rows in [[line(21)], [dict(product_id=PRODUCT, gold_option_id=FIRST, quantity=1)], [line(1, 2), line(20, 2)]]:
        with pytest.raises(AppError):
            await quotes.price_cart(session, CartQuoteBody(items=rows))
    with pytest.raises(ValidationError):
        CartQuoteBody(items=[line(5), line(5)])


@pytest.mark.asyncio
async def test_display_and_sql_use_minimum_not_maximum_and_one_gram_is_valid(ranges):
    db, session, product = ranges
    choices = await read_options(session, [PRODUCT])
    rates = {"18k": Decimal(140000), "22k": Decimal(160000)}
    assert calculate_price(product, rates, ["18k", "22k"], gold_options=choices).amount == 140000
    assert db.scalar(select(display_price_expression()).where(type(product).id == PRODUCT)) == 140000
    assert calculate_price(product, rates, ["18k"], "18k", choices, FIRST, 20).amount == 2800000
    db.get(GoldOption, FIRST).max_weight_grams = 1
    snapshot, _ = await quotes.price_cart(session, CartQuoteBody(items=[line(1)]))
    assert snapshot["subtotal"] == "140000.00"


@pytest.mark.asyncio
async def test_held_ranges_cannot_change_bounds_or_mode(ranges):
    db, session, product = ranges
    await inventory.reserve(session, unpaid_order(), {(PRODUCT, FIRST): 1}, {PRODUCT: product})
    db.flush()
    body = SimpleNamespace(uses_gold_options=True, gold_options=[SimpleNamespace(
        id=FIRST, karat="18k", weight_grams=Decimal(1), max_weight_grams=10, stock=3, expected_stock=3)])
    with pytest.raises(AppError) as failure:
        await save_options(session, product, body, previous_mode=True)
    assert failure.value.code == "STOCK_RESERVED"
    assert db.get(GoldOption, FIRST).max_weight_grams == 20


@pytest.mark.asyncio
async def test_explicit_conversion_keeps_old_records_and_does_not_copy_stock(monkeypatch):
    engine, db, session, product = fixture()
    monkeypatch.setattr(catalog_publication, "advisory", AsyncMock())
    monkeypatch.setattr(catalog, "images", AsyncMock(return_value=[]))
    body = ProductBody(name=product.name, slug=product.slug, category_id=CATEGORY, description="Saved",
        status="draft", is_gold_karat_priced=True, uses_gold_options=True,
        gold_options=[{"karat": "18k", "weight_grams": "1", "max_weight_grams": 20, "stock": 2}])
    with pytest.raises(AppError, match="Use Inventory"):
        await catalog.save(session, "products", body, PRODUCT)
    product.stock = db.get(GoldOption, FIRST).stock = db.get(GoldOption, SECOND).stock = 0
    db.commit()
    body = ProductBody.model_validate(body.model_dump() | {"gold_options": [
        {"karat": "18k", "weight_grams": "1", "max_weight_grams": 20, "stock": 0}]})
    saved = await catalog.save(session, "products", body, PRODUCT)
    assert saved.stock == 0 and len(saved.gold_options) == 1
    assert saved.gold_options[0].max_weight_grams == 20 and saved.pricing_type == "starting_from"
    assert not db.get(GoldOption, FIRST).is_active and db.get(GoldOption, FIRST).stock == 0
    assert not db.get(GoldOption, SECOND).is_active
    assert saved.display_price.reason == "GOLD_OPTION_UNAVAILABLE"
    from app.modules.inventory.services import ledger
    from app.modules.inventory.schemas.adjustment import Adjustment
    monkeypatch.setattr(ledger, "advisory", AsyncMock())
    receipt = Adjustment(product_id=PRODUCT, gold_option_id=saved.gold_options[0].id, expected_stock=0,
                         expected_option_stock=0, kind="receipt", change=2, reason_code="received")
    await ledger.write(session, receipt, "receive-01", "staff")
    refreshed = await catalog.output(session, "products", product, public=False)
    assert refreshed.display_price.amount == 140000
    db.close()
    engine.dispose()


def test_schema_forbids_mixed_modes_duplicate_carats_and_nonwhole_maximum():
    values = dict(name="Bracelet", slug="bracelet", category_id=CATEGORY, description="Saved",
        is_gold_karat_priced=True, uses_gold_options=True)
    row = dict(karat="18k", weight_grams="1", max_weight_grams=20, stock=3)
    for rows in [[row, {"karat": "22k", "weight_grams": "2", "stock": 1}],
                 [row, row], [row | {"max_weight_grams": 1.5}], [row | {"weight_grams": "2"}]]:
        with pytest.raises(ValidationError):
            ProductBody(**values, gold_options=rows)
    assert ProductBody(**values, gold_options=[row | {"max_weight_grams": 1}]).pricing_type == "fixed"
