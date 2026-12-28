from datetime import timedelta
from unittest.mock import AsyncMock

import pytest
from sqlalchemy import select

from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption
from app.modules.catalog.schemas.catalog import ProductBody
from app.modules.catalog.services.catalog import remove, save
from app.modules.inventory.models.ledger import ExternalSale, Movement
from app.modules.inventory.schemas.ledger import Adjustment, CloseBody, Collection, SaleBody
from app.modules.inventory.schemas.stock import InventoryFilters
from app.modules.inventory.schemas.history import MovementFilters
from app.modules.inventory.services.history import history
from app.modules.inventory.services import inventory, ledger, reads
from app.modules.inventory.services.stock import inventory_stock
from app.modules.notifications.services import notifications
from app.modules.orders.services.admin_order_filters import LAGOS
from gold_harness import FIRST, NOW, PRODUCT, SECOND, fixture, unpaid_order


@pytest.fixture
def store(monkeypatch):
    monkeypatch.setattr(ledger, "advisory", AsyncMock())
    engine, db, session, product = fixture()
    yield db, session, product
    db.close()
    engine.dispose()


def sale(**overrides):
    fields = dict(item=dict(product_id=PRODUCT, quantity=2, gold_option_id=FIRST),
                  unit_price="200", reference="ig-1", receipt="rc-1", amount="100",
                  channel="instagram", availability_mode="owned_stock")
    return SaleBody(**(fields | overrides))


async def test_inventory_excludes_deposits_once_alongside_website_holds(store):
    db, session, product = store
    await inventory.reserve(session, unpaid_order(), {(PRODUCT, FIRST): 1}, {PRODUCT: product})
    db.flush()
    deposit = await ledger.write(session, sale(), "deposit-1", "staff")

    async def counts():
        page = await inventory_stock(session, InventoryFilters())
        row, = page.items
        option = next(item for item in row.options if item.id == FIRST)
        assert (option.physical, option.reserved, option.available) == (1, 1, 0)
        return row.physical, row.reserved, row.available

    assert await counts() == (2, 1, 1)
    balance = Collection(receipt="rc-2", amount="300")
    await ledger.write(session, balance, "balance-1", "staff", str(deposit.id))
    assert await counts() == (2, 1, 1)


async def test_deposit_partial_completion_return_and_gross(store):
    db, session, product = store
    data = await ledger.write(session, sale(), "record-01", "staff")
    identifier = str(data.id)
    assert data.balance_due == 300 and product.stock == 2 and data.snapshot.karat == "18k"
    assert db.get(GoldOption, FIRST).stock == 1
    assert (await ledger.write(session, sale(), "record-01", "staff")).id == data.id
    with pytest.raises(AppError):
        await ledger.write(session, sale(), "record-01", "other")
    partial = Collection(receipt="rc-2", amount="50")
    data = await ledger.write(session, partial, "collect-1", "staff", identifier)
    assert data.balance_due == 250 and data.collected == 150
    with pytest.raises(AppError):
        await ledger.write(session, Collection(receipt="rc-3", amount="251"), "collect-2", "staff", identifier)
    data = await ledger.write(session, Collection(receipt="rc-3", amount="250"), "collect-2", "staff", identifier)
    assert data.status == "completed" and data.balance_due == 0 and product.stock == 2
    close = CloseBody(action="returned", reason="Inspected", restock=True)
    await ledger.write(session, close, "return-01", "staff", identifier)
    with pytest.raises(AppError):
        await ledger.write(session, close, "return-02", "staff", identifier)
    assert product.stock == 4 and db.get(GoldOption, FIRST).stock == 3
    rows = await history(session, MovementFilters(page_size=2, sale_id=data.id))
    assert rows["pieces_in"] == rows["pieces_out"] == 2
    assert rows["total"] == 4 and len(rows["items"]) == 2
    day = NOW.astimezone(LAGOS).date()
    web, ig, wa, offline = await reads.channels(session, day, day)
    assert ig.gross_collected == 400 and ig.receipts == 3
    assert web.basis == "bachs_verified" and web.receipts == wa.receipts == offline.receipts == 0
    with pytest.raises(AppError):
        await reads.channels(session, day, day - timedelta(days=1))


async def test_duplicate_receipt_rolls_back_and_cancel_once(store):
    db, session, product = store
    data = await ledger.write(session, sale(), "record-01", "staff")
    with pytest.raises(AppError):
        await ledger.write(session, Collection(amount=50, receipt="RC-1"), "collect-1", "staff", str(data.id))
    assert db.get(ExternalSale, str(data.id)).collected == 100
    close = CloseBody(action="cancelled", reason="Cancelled", restock=True)
    for _ in range(2):
        result = await ledger.write(session, close, "cancel-01", "staff", str(data.id))
        assert result.balance_due == 0 and product.stock == 4


async def test_owned_reservation_blocks_correction_and_sale(store):
    db, session, product = store
    order = unpaid_order()
    await inventory.reserve(session, order, {(PRODUCT, FIRST): 2}, {PRODUCT: product})
    db.flush()
    correction = Adjustment(product_id=PRODUCT, gold_option_id=FIRST, kind="correction", change=-2, reason_code="count_error",
                            expected_stock=4, expected_option_stock=3, reason="Count")
    for request in (sale(), correction):
        with pytest.raises(AppError):
            await ledger.write(session, request, "blocked-1", "staff")
    assert product.stock == 4
    with pytest.raises(AppError) as conflict:
        await ledger.write(session, sale(), "blocked-2", "staff")
    assert "item.quantity" in conflict.value.field_errors
    assert await inventory.consume_order(session, order, {PRODUCT: product})
    assert db.scalar(select(Movement)).kind == "website" and product.stock == 2


async def test_supplier_full_sale_and_return_without_physical_stock(store):
    db, session, product = store
    product.availability_mode = "supplier"
    db.commit()
    with pytest.raises(AppError):
        await ledger.write(session, sale(availability_mode="supplier"), "disabled", "staff")
    product.supplier_available = True
    db.commit()
    data = await ledger.write(session, sale(availability_mode="supplier", amount="400"), "record-01", "staff")
    assert data.status == "completed" and product.stock == 4
    close = CloseBody(action="returned", reason="Supplier return", restock=True)
    with pytest.raises(AppError):
        await ledger.write(session, close, "return-01", "staff", str(data.id))
    await ledger.write(session, close.model_copy(update={"restock": False}), "return-02", "staff", str(data.id))
    assert product.stock == 4 and db.get(GoldOption, FIRST).stock == 3


async def test_adjustment_thresholds_and_replay(store, monkeypatch):
    db, session, product = store
    notify = AsyncMock()
    monkeypatch.setattr(notifications, "admins", notify)
    for index, (option, change) in enumerate(((FIRST, 2), (FIRST, -1), (FIRST, -4), (SECOND, -1))):
        body = Adjustment(product_id=PRODUCT, gold_option_id=option, change=change, reason="Verified count",
                          expected_stock=product.stock, expected_option_stock=db.get(GoldOption, option).stock,
                          reason_code="received" if change > 0 else "count_error",
                          kind="receipt" if change > 0 else "correction")
        for _ in range(2):
            result = await ledger.write(session, body, f"adjust-0{index}", "staff")
            assert result.stock_after - result.stock_before == change
    assert product.stock == 0 and notify.await_count == 2


async def test_fixed_stock_stale_edit_and_external_history_protection(store):
    db, session, product = store
    product.uses_gold_options = product.is_gold_karat_priced = False
    product.pricing_type = "fixed"
    product.price = 200
    from app.modules.catalog.models.catalog import ProductOption
    db.query(ProductOption).delete()
    db.commit()
    await ledger.write(session, sale(item=dict(product_id=PRODUCT, quantity=1)), "fixed-01", "staff")
    body = ProductBody(name=product.name, category_id=product.category_id, slug=product.slug,
                       description="Saved description", price=200, stock=4, expected_stock=4)
    with pytest.raises(AppError) as stale:
        await save(session, "products", body, PRODUCT)
    assert stale.value.code == "STOCK_CHANGED" and product.stock == 3
    with pytest.raises(AppError) as protected:
        await remove(session, "products", PRODUCT)
    assert protected.value.code == "ARCHIVE_REQUIRED"
