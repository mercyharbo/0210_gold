from datetime import timedelta
from decimal import Decimal
from unittest.mock import AsyncMock

import pytest
from pydantic import TypeAdapter, ValidationError
from sqlalchemy import select

from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption, GoldRate, Product
from app.modules.catalog.schemas.catalog import ProductBody
from app.modules.catalog.services import catalog_publication
from app.modules.catalog.services.catalog_filters import display_price_expression
from app.modules.catalog.services.gold_options import read_options
from app.modules.checkout.schemas.checkout import CartQuoteBody
from app.modules.checkout.services.quotes import price_cart
from app.modules.orders.services.commerce_common import now
from app.modules.pricing.models.gold import GoldRateVersion
from app.modules.pricing.schemas.gold import Karat, ManualRateBody, PurityBody
from app.modules.pricing.services import purities, rate_writes
from app.modules.pricing.services.pricing import calculate_price
from app.modules.pricing.services.rate_reads import load_rates
from app.modules.pricing.services.product_policy import effective_pricing
from gold_harness import CATEGORY, FIRST, PRODUCT, fixture


@pytest.fixture
def database(monkeypatch):
    engine, db, session, product = fixture()
    for module in (purities, rate_writes, catalog_publication):
        monkeypatch.setattr(module, "advisory", AsyncMock())
    yield db, session, product
    db.close()
    engine.dispose()


def rate_body(**changes):
    return ManualRateBody.model_validate({"rate": "150000", "basis": "selling", "source_label": "Owner-approved rate",
                                          "observed_at": now() - timedelta(minutes=1), **changes})


def test_all_valid_purity_labels_and_invalid_bounds():
    adapter = TypeAdapter(Karat)
    for number in range(1, 25):
        assert adapter.validate_python(f"{number}k") == f"{number}k"
    for value in ("0k", "25k", "01k", "18K", "gold", 18):
        with pytest.raises(ValidationError):
            adapter.validate_python(value)


@pytest.mark.asyncio
async def test_rate_requires_enabled_purity_and_revision_and_keeps_audit(database):
    db, session, _ = database
    with pytest.raises(AppError) as error:
        await rate_writes.set_manual_rate(session, "14k", rate_body(), None)
    assert error.value.code == "GOLD_PURITY_DISABLED"
    await session.rollback()
    await purities.set_purity(session, "14k", PurityBody(is_active=True))
    first = await rate_writes.set_manual_rate(session, "14k", rate_body(), None)
    revision = first.revision
    assert first.basis == "selling" and db.query(GoldRateVersion).count() == 1
    with pytest.raises(AppError) as error:
        await rate_writes.set_manual_rate(session, "14k", rate_body(), None)
    assert error.value.code == "GOLD_RATE_CHANGED"
    await session.rollback()
    updated = await rate_writes.set_manual_rate(session, "14k", rate_body(expected_revision=revision), None)
    assert updated.revision != revision
    assert db.query(GoldRateVersion).count() == 2
    assert db.get(GoldRateVersion, revision).rate == Decimal(150000)


@pytest.mark.asyncio
async def test_purity_cannot_disable_active_products_and_new_draft_purities_need_configuration(database):
    _, session, _ = database
    with pytest.raises(AppError) as error:
        await purities.set_purity(session, "18k", PurityBody(is_active=False))
    assert error.value.code == "PURITY_IN_USE"
    await session.rollback()
    body = ProductBody(name="Ring", slug="ring", category_id=CATEGORY, description="Fixture",
        is_gold_karat_priced=True, uses_gold_options=True, gold_options=[{"karat": "14k", "weight_grams": "2.125", "stock": 1}])
    with pytest.raises(AppError) as error:
        await catalog_publication.publication(session, body)
    assert error.value.code == "GOLD_PURITY_DISABLED"


@pytest.mark.asyncio
async def test_breakdown_privacy_and_python_sql_checkout_agree(database):
    db, session, product = database
    product.retail_addition_fixed = Decimal("1000.50")
    product.retail_addition_per_gram = Decimal("250.25")
    product.retail_addition_percent = Decimal("10.50")
    product.show_gold_breakdown = False
    option = db.get(GoldOption, FIRST)
    option.weight_grams, option.max_weight_grams = Decimal(1), 20
    db.commit()
    rates = await load_rates(session)
    choices = await read_options(session, [PRODUCT])
    assert calculate_price(product, rates, ["18k"], "18k", choices, FIRST).breakdown is None
    product.show_gold_breakdown = True
    row = db.get(GoldRate, ("18k", "selling"))
    row.basis, row.source_label = "selling", "Private source details"
    db.commit()
    rates = await load_rates(session)
    preview = calculate_price(product, rates, ["18k"], "18k", choices, FIRST, Decimal("2.125"))
    breakdown = preview.breakdown
    assert breakdown is not None and breakdown.weight_grams == Decimal("2.125")
    assert "Private source details" not in breakdown.model_dump_json() and "supplier" not in breakdown.model_dump_json()
    assert sum((getattr(breakdown, field) for field in ("gold_amount", "making_charge", "retail_fixed",
        "retail_per_gram_amount", "retail_percentage_amount", "rounding_adjustment")), Decimal(0)) == preview.amount
    minimum = calculate_price(product, rates, ["18k", "22k"], gold_options=choices)
    sql = db.scalar(select(display_price_expression()).where(Product.id == PRODUCT))
    assert minimum.amount == int(sql) == 140000
    assert preview.amount == 297500
    body = CartQuoteBody(items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "weight_grams": "2.125", "quantity": 2}])
    snapshot, quantities = await price_cart(session, body)
    assert snapshot["subtotal"] == f"{Decimal(preview.amount) * 2:.2f}"
    assert snapshot["items"][0]["price_breakdown"]["total"] == preview.amount
    assert snapshot["items"][0]["pricing_rate_revision"] == row.revision
    assert quantities == {(PRODUCT, FIRST): 2}


@pytest.mark.asyncio
async def test_separate_costs_do_not_reprice_or_supply_missing_selling_rates(database):
    db, session, product = database
    selling = db.get(GoldRate, ("18k", "selling"))
    revision = selling.revision
    cost = await rate_writes.set_manual_rate(session, "18k", rate_body(basis="supplier", rate="101000"), None)
    assert cost.revision != revision and selling.revision == revision
    assert (await load_rates(session))["18k"] == Decimal(140000)
    assert db.scalar(select(display_price_expression()).where(Product.id == PRODUCT)) == 280000
    assert db.get(GoldRateVersion, cost.revision).basis == "supplier"
    new_cost = await rate_writes.set_manual_rate(session, "18k", rate_body(
        basis="supplier", rate="105000", expected_revision=cost.revision), None)
    assert (await load_rates(session))["18k"] == Decimal(140000)
    product.show_gold_breakdown = True
    db.commit()
    cost_revision = new_cost.revision
    await rate_writes.set_manual_rate(session, "18k", rate_body(expected_revision=revision), None)
    assert db.get(GoldRate, ("18k", "supplier")).revision == cost_revision
    assert (await load_rates(session))["18k"] == Decimal(150000)
    selling.expires_at = now() - timedelta(minutes=1)
    db.commit()
    assert "18k" not in await load_rates(session)
    assert db.scalar(select(display_price_expression()).where(Product.id == PRODUCT)) == 560000
    body = CartQuoteBody(items=[{"product_id": PRODUCT, "gold_option_id": FIRST, "quantity": 1}])
    with pytest.raises(AppError) as error:
        await price_cart(session, body)
    assert error.value.code == "PRICE_UNAVAILABLE"


@pytest.mark.parametrize("field", ["retail_addition_fixed", "retail_addition_per_gram", "retail_addition_percent", "making_charge"])
def test_product_write_cannot_stack_margin(field):
    with pytest.raises(ValidationError) as failure:
        ProductBody(name="Piece", slug="piece", category_id=CATEGORY, description="Details",
                    is_gold_karat_priced=True, uses_gold_options=True,
                    gold_options=[{"karat": "18k", "weight_grams": "2", "stock": 1}], **{field: "1"})
    assert failure.value.errors()[0]["loc"] == (field,)


@pytest.mark.asyncio
async def test_cross_basis_revision_and_future_observation_are_rejected(database):
    db, session, product = database
    product.show_gold_breakdown = True
    db.commit()
    revision = db.get(GoldRate, ("18k", "selling")).revision
    with pytest.raises(AppError) as error:
        await rate_writes.set_manual_rate(session, "18k", rate_body(basis="supplier", expected_revision=revision), None)
    assert error.value.code == "GOLD_RATE_CHANGED"
    await session.rollback()
    assert db.get(GoldRate, ("18k", "selling")).basis == "selling" and db.query(GoldRateVersion).count() == 0
    with pytest.raises(AppError) as error:
        await rate_writes.set_manual_rate(session, "18k", rate_body(expected_revision=revision,
            observed_at=now() + timedelta(days=1)), None)
    assert error.value.code == "INVALID_RATE_TIME"


def test_retained_adjustments_require_explicit_clearing_before_fixed_mode(database):
    _, _, product = database
    product.retail_addition_fixed = Decimal(100)
    body = ProductBody(name="Ring", slug="ring", category_id=CATEGORY, description="Fixture", price="100")
    with pytest.raises(AppError) as error:
        effective_pricing(body, product)
    assert error.value.code == "GOLD_ADDITIONS_REQUIRE_GOLD" and error.value.status_code == 422
    cleared = body.model_copy(update={"retail_addition_fixed": Decimal(0)})
    assert effective_pricing(cleared, product).retail_addition_fixed == 0
