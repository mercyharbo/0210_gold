from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock
import pytest
from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption
from app.modules.catalog.services import catalog
from app.modules.catalog.services.gold_options import save_options
from gold_harness import fixture, FIRST


@pytest.mark.asyncio
async def test_stale_stock_and_missing_identity_cannot_restore_sold_pieces():
    engine, db, session, product = fixture()
    row = db.get(GoldOption, FIRST)
    row.stock = 2
    db.commit()
    values = dict(id=FIRST, karat="18k", weight_grams=Decimal("2"), stock=3)
    for changes, code in [({"expected_stock": 3}, "STOCK_CHANGED"),
                          ({"expected_stock": None}, "STOCK_CHANGED"),
                          ({"id": None, "expected_stock": None}, "GOLD_OPTION_CONFLICT")]:
        body = SimpleNamespace(uses_gold_options=True,
            gold_options=[SimpleNamespace(**(values | changes))])
        with pytest.raises(AppError) as result:
            await save_options(session, product, body, previous_mode=True)
        assert result.value.code == code
        assert row.stock == 2
    db.close()
    engine.dispose()


@pytest.mark.asyncio
async def test_retired_combination_reuses_its_identity_when_explicitly_added():
    engine, db, session, product = fixture()
    row = db.get(GoldOption, FIRST)
    row.is_active = False
    db.commit()
    body = SimpleNamespace(uses_gold_options=True, gold_options=[SimpleNamespace(
        id=None, karat="18k", weight_grams=Decimal("2"), stock=1)])
    await save_options(session, product, body, previous_mode=True)
    db.flush()
    assert row.id == FIRST and row.is_active and row.stock == 1
    assert db.query(GoldOption).count() == 2
    db.close()
    engine.dispose()


@pytest.mark.asyncio
async def test_recorded_option_orders_require_archiving(monkeypatch):
    product = SimpleNamespace(uses_gold_options=True)
    session = SimpleNamespace(scalar=AsyncMock(side_effect=[product, "recorded-hold"]),
                              delete=AsyncMock(), commit=AsyncMock())
    monkeypatch.setattr(catalog, "record", AsyncMock(return_value=product))
    monkeypatch.setattr(catalog, "held_quantity", AsyncMock(return_value=0))
    with pytest.raises(AppError) as result:
        await catalog.remove(session, "products", FIRST)
    assert result.value.code == "ARCHIVE_REQUIRED"
    session.delete.assert_not_called()
    session.commit.assert_not_called()
