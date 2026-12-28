"""Exercise the real sale writer on a disposable, local SQLite catalogue."""
from decimal import Decimal
from unittest.mock import AsyncMock

import pytest
from sqlalchemy import select

from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption, Product
from app.modules.catalog.services.catalog import remove
from app.modules.inventory.models.ledger import ExternalSale, Movement
from app.modules.inventory.schemas.ledger import CloseBody, Collection, SaleBatch
from app.modules.inventory.services import inventory, ledger, reads
from app.modules.inventory.schemas.sale_history import SaleFilters
from app.modules.inventory.services.sale_history import sale_history
from app.modules.orders.models.commerce import new_id
from app.modules.orders.services.admin_order_filters import LAGOS
from gold_harness import CATEGORY, FIRST, NOW, PRODUCT, SECOND, fixture, unpaid_order

RING = "00000000-0000-4000-8000-000000000005"
CUSTOMER = dict(name="Ada Example", phone="+2348012345678", email="ada@example.test")


@pytest.fixture
def store(monkeypatch):
    monkeypatch.setattr(ledger, "advisory", AsyncMock())
    engine, db, session, bracelet = fixture()
    ring = Product(id=RING, name="Ring", slug="ring", category_id=CATEGORY, pricing_type="fixed",
                   price=125, stock=5, status="active", description="Gold ring")
    db.add(ring)
    db.commit()
    try:
        yield db, session, bracelet, ring
    finally:
        db.close()
        engine.dispose()


def piece(product_id, price, quantity=1, source="owned_stock", **selection):
    return dict(item=dict(product_id=product_id, quantity=quantity, **selection),
                unit_price=price, availability_mode=source)


def batch(**changes):
    fields = dict(channel="whatsapp", reference="wa-123", receipt="payment-1", amount="100.03",
                  items=[piece(PRODUCT, "200.01", 2, gold_option_id=FIRST), piece(RING, "100.49")])
    return SaleBatch(**(fields | changes))


async def test_batch_deposit_persists_negotiated_prices_and_counts_each_receipt_once(store):
    db, session, bracelet, ring = store
    request = batch(customer=CUSTOMER)
    sale = await ledger.write(session, request, "batch-01", "staff")
    assert sale.status == "deposit" and sale.balance_due == Decimal("400.48")
    assert sale.created_at.utcoffset() is not None
    assert sale.total == Decimal("500.51") and sale.collected == Decimal("100.03")
    assert (bracelet.stock, db.get(GoldOption, FIRST).stock, ring.stock) == (2, 1, 4)
    assert ring.price == 125
    movements = db.scalars(select(Movement).where(Movement.sale_id == str(sale.id))).all()
    assert {m.product_id: m.stock_after - m.stock_before for m in movements} == {PRODUCT: -2, RING: -1}
    assert [m.receipt for m in movements if m.receipt] == ["PAYMENT-1"]
    assert all(m.actor_id == "staff" for m in movements)

    db.expire_all()
    replay = await ledger.write(session, request, "batch-01", "staff")
    assert replay.id == sale.id and replay.customer.model_dump() == CUSTOMER
    assert [(str(line.product_id), line.quantity, line.snapshot.unit_price) for line in replay.lines] == [
        (PRODUCT, 2, Decimal("200.01")), (RING, 1, Decimal("100.49")),
    ]
    assert [line.line_total for line in replay.lines] == [Decimal("400.02"), Decimal("100.49")]
    assert replay.lines[0].snapshot.karat == "18k"
    payment = Collection(receipt="payment-2", amount="400.48")
    for _ in range(2):
        paid = await ledger.write(session, payment, "collect-01", "staff", str(sale.id))
        assert paid.status == "completed" and paid.balance_due == 0
    assert (bracelet.stock, db.get(GoldOption, FIRST).stock, ring.stock) == (2, 1, 4)
    day = NOW.astimezone(LAGOS).date()
    web, ig, wa, offline = await reads.channels(session, day, day)
    assert wa.gross_collected == Decimal("500.51") and wa.receipts == 2
    assert web.receipts == ig.receipts == offline.receipts == 0
    with pytest.raises(AppError) as conflict:
        await remove(session, "products", RING)
    assert conflict.value.code == "ARCHIVE_REQUIRED"


async def test_changed_retries_and_duplicate_receipt_do_not_debit_additional_stock(store):
    db, session, bracelet, ring = store
    await ledger.write(session, batch(), "batch-02", "staff")
    for body, actor in [(batch(customer=CUSTOMER), "staff"), (batch(), "other")]:
        with pytest.raises(AppError) as conflict:
            await ledger.write(session, body, "batch-02", actor)
        assert conflict.value.code == "IDEMPOTENCY_CONFLICT"
    request = batch(channel="offline", reference="new-ref", receipt="PAYMENT-1",
                    items=[piece(RING, "100.49"), piece(PRODUCT, "200.01", gold_option_id=FIRST)])
    with pytest.raises(AppError) as duplicate:
        await ledger.write(session, request, "batch-03", "staff")
    assert duplicate.value.code == "INVENTORY_CONFLICT"
    assert (bracelet.stock, db.get(GoldOption, FIRST).stock, ring.stock) == (2, 1, 4)
    assert len(db.scalars(select(ExternalSale)).all()) == 1
    assert len(db.scalars(select(Movement)).all()) == 2


@pytest.mark.parametrize(("amount", "action"), [("100.03", "cancelled"), ("500.51", "returned")])
async def test_mixed_sale_restores_only_owned_stock_once_even_when_supplier_is_first(store, amount, action):
    db, session, bracelet, ring = store
    ring.availability_mode, ring.supplier_available = "supplier", True
    db.commit()
    request = batch(items=[piece(RING, "100.49", source="supplier"),
                           piece(PRODUCT, "200.01", 2, gold_option_id=FIRST)], amount=amount)
    sale = await ledger.write(session, request, "mixed-01", "staff")
    assert sale.customer is None and sale.lines[0].snapshot.availability_mode == "supplier"
    assert (bracelet.stock, db.get(GoldOption, FIRST).stock, ring.stock) == (2, 1, 5)
    close = CloseBody(action=action, restock=True, reason="Owned pieces recovered and checked")
    for _ in range(2):
        closed = await ledger.write(session, close, "close-01", "staff", str(sale.id))
        assert closed.status == action and closed.balance_due == 0
    assert (bracelet.stock, db.get(GoldOption, FIRST).stock, ring.stock) == (4, 3, 5)


async def test_only_the_short_gold_option_receives_a_quantity_error(store):
    db, session, bracelet, _ = store
    request = batch(items=[piece(PRODUCT, "100", gold_option_id=FIRST),
                           piece(PRODUCT, "200", 2, gold_option_id=SECOND)])
    with pytest.raises(AppError) as conflict:
        await ledger.write(session, request, "short-01", "staff")
    assert conflict.value.code == "INSUFFICIENT_STOCK"
    assert set(conflict.value.field_errors) == {"items.1.item.quantity"}
    assert (bracelet.stock, db.get(GoldOption, FIRST).stock, db.get(GoldOption, SECOND).stock) == (4, 3, 1)


async def test_failed_restock_of_second_line_rolls_back_first_line_and_sale_state(store):
    db, session, bracelet, ring = store
    sale = await ledger.write(session, batch(), "deposit-1", "staff")
    ring.availability_mode = "supplier"
    db.commit()
    close = CloseBody(action="cancelled", restock=True, reason="Recovered pieces")
    with pytest.raises(AppError) as conflict:
        await ledger.write(session, close, "close-02", "staff", str(sale.id))
    assert conflict.value.code == "STOCK_SOURCE_CHANGED"
    await session.rollback()
    assert (bracelet.stock, db.get(GoldOption, FIRST).stock, ring.stock) == (2, 1, 4)
    assert db.get(ExternalSale, str(sale.id)).status == "deposit"
    assert db.scalar(select(Movement).where(Movement.kind == "cancelled")) is None


async def test_different_gram_weights_share_one_pool_and_respect_checkout_holds(store):
    db, session, bracelet, ring = store
    option = db.get(GoldOption, FIRST)
    option.weight_grams, option.max_weight_grams = 1, 10
    order = unpaid_order()
    await inventory.reserve(session, order, {(PRODUCT, FIRST): 2}, {PRODUCT: bracelet})
    db.commit()
    request = batch(items=[
        piece(RING, "150"),
        piece(PRODUCT, "200", gold_option_id=FIRST, weight_grams="1.25"),
        piece(PRODUCT, "300", gold_option_id=FIRST, weight_grams="2.75"),
    ])
    with pytest.raises(AppError) as conflict:
        await ledger.write(session, request, "held-001", "staff")
    assert conflict.value.code == "INSUFFICIENT_STOCK"
    assert "items.1.item.quantity" in conflict.value.field_errors
    await session.rollback()
    assert (bracelet.stock, option.stock, ring.stock) == (4, 3, 5)
    assert db.scalar(select(ExternalSale)) is None and db.scalar(select(Movement)) is None
    await inventory.release_order(session, order.id)
    db.commit()
    sale = await ledger.write(session, request, "held-002", "staff")
    assert [line.snapshot.weight_grams for line in sale.lines] == [None, Decimal("1.25"), Decimal("2.75")]
    assert (bracelet.stock, option.stock, ring.stock) == (2, 1, 4)


async def test_pre_migration_deposit_reads_collects_and_restocks_as_one_line(store):
    db, session, _, ring = store
    identifier = new_id()
    db.add(ExternalSale(
        id=identifier, channel="offline", reference="OLD-REF", product_id=RING, quantity=2,
        total=200, collected=80, status="deposit",
        snapshot=dict(name="Original ring", sku=None, availability_mode="owned_stock", unit_price="100.00"),
    ))
    db.commit()
    history = await sale_history(session, SaleFilters(reference="OLD-REF"))
    legacy, = history["items"]
    line, = legacy.lines
    assert line.quantity == 2 and line.snapshot.name == "Original ring" and legacy.customer is None
    await ledger.write(session, Collection(receipt="rc-old", amount=120), "legacy-1", "staff", identifier)
    assert ring.stock == 5
    closed = CloseBody(action="returned", restock=True, reason="Inspected")
    await ledger.write(session, closed, "legacy-2", "staff", identifier)
    assert ring.stock == 7
