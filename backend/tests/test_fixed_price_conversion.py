from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock
import pytest
from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption
from app.modules.orders.models.commerce import OrderItem, Reservation
from app.modules.catalog.schemas.catalog import ProductBody
from app.modules.catalog.services import catalog
from app.modules.catalog.services import catalog_publication
from app.modules.inventory.services import inventory
from gold_harness import fixture, PRODUCT, FIRST, SECOND, CATEGORY, unpaid_order


@pytest.fixture
def product_data(monkeypatch):
    engine, db, session, product = fixture()
    monkeypatch.setattr(catalog_publication, "advisory", AsyncMock())
    monkeypatch.setattr(catalog, "images", AsyncMock(return_value=[]))
    yield db, session, product
    db.close()
    engine.dispose()


def configured(product, stock=0):
    return ProductBody(name=product.name, slug=product.slug, category_id=CATEGORY,
        description="Fixed-price watch", status="draft", price="250000.00", stock=stock,
        is_gold_karat_priced=False, uses_gold_options=False, gold_options=[])


@pytest.mark.asyncio
@pytest.mark.parametrize("ranges", [False, True])
async def test_saved_draft_can_become_fixed_without_rewriting_history(product_data, ranges):
    db, session, product = product_data
    product.status = "draft"
    if ranges:
        row = db.get(GoldOption, FIRST)
        row.weight_grams, row.max_weight_grams = Decimal(1), 20
    snapshot = {"name": "Previously purchased piece", "weight_grams": "5", "unit_price": "700000.00"}
    history = OrderItem(order_id="historical-fixture", product_id=PRODUCT, quantity=1,
                        unit_price=Decimal(700000), snapshot=snapshot, position=0)
    db.add(history)
    db.commit()
    with pytest.raises(AppError, match="Use Inventory"):
        await catalog.save(session, "products", configured(product), PRODUCT)
    product.stock = db.get(GoldOption, FIRST).stock = db.get(GoldOption, SECOND).stock = 0
    db.commit()
    saved = await catalog.save(session, "products", configured(product), PRODUCT)
    assert saved.id == PRODUCT and not saved.uses_gold_options and not saved.is_gold_karat_priced
    assert saved.display_price.amount == 250000 and saved.stock == 0 and saved.gold_options == []
    assert not db.get(GoldOption, FIRST).is_active and not db.get(GoldOption, SECOND).is_active
    assert db.get(GoldOption, FIRST).stock == 0
    assert history.snapshot == snapshot and history.unit_price == Decimal(700000)


@pytest.mark.asyncio
@pytest.mark.parametrize("status", ["active", "archived"])
async def test_draft_status_in_same_request_cannot_bypass_previous_saved_status(product_data, status):
    db, session, product = product_data
    product.status = status
    db.commit()
    with pytest.raises(AppError) as failure:
        await catalog.save(session, "products", configured(product, stock=4), PRODUCT)
    assert failure.value.code == "GOLD_MODE_LOCKED"
    await session.rollback()
    db.refresh(product)
    assert product.uses_gold_options and product.status == status
    assert db.get(GoldOption, FIRST).is_active


@pytest.mark.asyncio
async def test_pending_order_holds_block_switch_atomically(product_data):
    db, session, product = product_data
    product.status = "draft"
    await inventory.reserve(session, unpaid_order(), {(PRODUCT, FIRST): 1}, {PRODUCT: product})
    db.commit()
    with pytest.raises(AppError) as failure:
        await catalog.save(session, "products", configured(product, stock=4), PRODUCT)
    assert failure.value.code == "STOCK_RESERVED"
    await session.rollback()
    db.refresh(product)
    assert product.uses_gold_options and db.get(GoldOption, FIRST).is_active
    assert db.query(Reservation).one().status == "held"


@pytest.mark.asyncio
async def test_converted_product_keeps_historical_option_deletion_protection(monkeypatch):
    product = SimpleNamespace(uses_gold_options=False)
    session = SimpleNamespace(scalar=AsyncMock(side_effect=[product, "historical-hold"]),
                              delete=AsyncMock(), commit=AsyncMock())
    monkeypatch.setattr(catalog, "record", AsyncMock(return_value=product))
    monkeypatch.setattr(catalog, "held_quantity", AsyncMock(return_value=0))
    with pytest.raises(AppError) as failure:
        await catalog.remove(session, "products", PRODUCT)
    assert failure.value.code == "ARCHIVE_REQUIRED"
    session.delete.assert_not_called()


def test_pricing_conflict_examples_match_error_contract():
    from app.modules.catalog.docs.product_messages import product_update_responses
    from app.schemas.envelope import ApiFailure
    examples = product_update_responses()[409]["content"]["application/json"]["examples"]
    for name, example in examples.items():
        parsed = ApiFailure.model_validate(example["value"])
        field = {"variantRevision": "variant_revision", "inventoryOnly": "stock"}.get(name, "uses_gold_options")
        assert parsed.status == 409 and field in parsed.error.field_errors
