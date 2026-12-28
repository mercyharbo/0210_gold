"""Execute aggregate queries against disposable in-memory records, never customer data."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import create_engine, event

from app.main import create_app  # Registers the existing model graph.
from app.modules.catalog.models.catalog import Category, Product
from app.modules.orders.models.commerce import Order, OrderItem, Reservation
from app.modules.payments.models.payments import PaymentAudit
from app.modules.reporting.services import overview_queries as queries
from app.modules.reporting.services.admin_overview import reporting_window

NOW = datetime(2026, 12, 3, 12, tzinfo=timezone.utc)


@pytest.fixture
def database():
    engine = create_engine("sqlite://")

    @event.listens_for(engine, "connect")
    def timezone_function(connection, _):
        def convert(zone, value):
            instant = datetime.fromisoformat(value).replace(tzinfo=timezone.utc)
            return instant.astimezone(ZoneInfo(zone)).isoformat(sep=" ")[:19]
        connection.create_function("timezone", 2, convert)

    tables = [Category.__table__, Product.__table__, Order.__table__, OrderItem.__table__,
              Reservation.__table__, PaymentAudit.__table__]
    for table in tables:
        table.create(engine)
    with engine.begin() as connection:
        yield connection
    engine.dispose()


def order(db, identifier, status="paid", guest=False, created=NOW):
    db.execute(Order.__table__.insert().values(
        id=identifier, customer_id=None if guest else "account", guest_session_id="guest" if guest else None,
        quote_id=f"quote-{identifier}", request_key=f"key-{identifier}", request_hash="hash",
        customer_email="fixture@example.test", shipping={"recipient_name": "Fixture"},
        subtotal=100, delivery=10, total=110, currency="NGN", status=status,
        expires_at=NOW + timedelta(hours=1), created_at=created,
    ))


def receipt(db, identifier, order_id, amount="110.01", at=NOW, **changes):
    values = dict(id=identifier, order_id=order_id, kind="payment_received", charge_id=identifier,
                  amount=Decimal(amount), currency="NGN", created_at=at)
    values.update(changes)
    db.execute(PaymentAudit.__table__.insert().values(**values))


def cohort():
    _, _, start, end = reporting_window("7d", NOW)
    return queries.paid_orders(start, end)


def test_receipts_count_once_exclude_unpaid_review_invalid_and_old_first_receipts(database):
    for identifier, status, guest in [("account", "paid", False), ("guest", "paid", True),
                                      ("review", "payment_review", False), ("unpaid", "awaiting_payment", False),
                                      ("old", "paid", False), ("invalid", "paid", False),
                                      ("foreign", "paid", False), ("pending-audit", "paid", False)]:
        order(database, identifier, status, guest)
        receipt(database, identifier, identifier)
    receipt(database, "duplicate", "account", "999.00", NOW + timedelta(minutes=1))
    receipt(database, "old-first", "old", at=NOW - timedelta(days=10))
    database.execute(PaymentAudit.__table__.update().where(PaymentAudit.id == "invalid").values(charge_id=None))
    database.execute(PaymentAudit.__table__.update().where(PaymentAudit.id == "foreign").values(currency="USD"))
    database.execute(PaymentAudit.__table__.update().where(PaymentAudit.id == "pending-audit").values(kind="payment_initiated"))
    result = database.execute(queries.metrics_query(cohort())).mappings().one()
    assert result["count"] == 2
    assert result["amount"] == Decimal("220.02")


def test_lagos_midnight_bounds_and_zero_cohort(database):
    _, end_date, start, end = reporting_window("7d", datetime(2026, 12, 2, 23, 30, tzinfo=timezone.utc))
    assert str(end_date) == "2026-12-03"
    assert start.hour == 23 and end.hour == 23
    order(database, "edge")
    receipt(database, "before", "edge", at=start - timedelta(microseconds=1))
    result = database.execute(queries.metrics_query(cohort())).mappings().one()
    assert result["count"] == 0 and result["amount"] == 0
    order(database, "midnight")
    receipt(database, "midnight", "midnight", at=datetime(2026, 12, 2, 23, 30, tzinfo=timezone.utc))
    days = database.execute(queries.trend_query(cohort())).mappings().all()
    assert str(days[0]["day"]) == "2026-12-03"


def test_deleted_product_uses_snapshot_and_aggregate_quantity(database):
    order(database, "one")
    order(database, "two", guest=True)
    receipt(database, "one", "one")
    receipt(database, "two", "two")
    for identifier, owner, quantity in [("item-a", "one", 2), ("item-b", "two", 3)]:
        database.execute(OrderItem.__table__.insert().values(
            id=identifier, order_id=owner, product_id=None, snapshot={"product_id": "deleted", "name": "Saved necklace"},
            quantity=quantity, unit_price=Decimal("10.01"), position=0,
        ))
    rows = database.execute(queries.products_query(cohort())).mappings().all()
    assert len(rows) == 1 and rows[0]["product_id"] is None
    assert rows[0]["name"] == "Saved necklace" and rows[0]["quantity"] == 5
    assert rows[0]["amount"] == Decimal("50.05")


def test_stock_subtracts_only_unexpired_holds_and_active_catalog(database):
    database.execute(Category.__table__.insert().values(
        id="category", name="Gold", slug="gold", category_type="jewelry", is_active=True,
    ))
    for identifier, stock, status in [("low", 6, "active"), ("expired", 6, "active"),
                                       ("out", 0, "active"), ("draft", 0, "draft")]:
        database.execute(Product.__table__.insert().values(
            id=identifier, name=identifier, slug=identifier, category_id="category", pricing_type="fixed",
            price=100, stock=stock, status=status, description="Fixture", making_charge=0,
        ))
    for identifier, product, status, expires in [("held", "low", "held", NOW + timedelta(seconds=1)),
                                                ("expired", "expired", "held", NOW),
                                                ("released", "expired", "released", NOW + timedelta(hours=1))]:
        database.execute(Reservation.__table__.insert().values(
            id=identifier, order_id=identifier, product_id=product, quantity=2, status=status, expires_at=expires,
        ))
    database.execute(Product.__table__.update().where(Product.id == "expired").values(availability_mode="supplier", stock=0))
    stock = database.execute(queries.stock_query(NOW)).mappings().one()
    assert dict(stock) == {"low_stock_products": 1, "out_of_stock_products": 1, "available_units": 4}
    database.execute(Category.__table__.update().values(is_active=False))
    assert all(value == 0 for value in database.execute(queries.stock_query(NOW)).one())


def test_recent_orders_are_bounded_ordered_and_effectively_expired(database):
    for index in range(8):
        order(database, str(index), "awaiting_payment", index % 2 == 0, NOW - timedelta(minutes=index))
    database.execute(Order.__table__.update().values(expires_at=NOW))
    _, _, start, end = reporting_window("7d", NOW)
    rows = database.execute(queries.recent_query(start, end, NOW)).mappings().all()
    assert [row["id"] for row in rows] == ["0", "1", "2", "3", "4"]
    assert all(row["status"] == "expired" for row in rows)


def test_attention_ignores_period_and_never_counts_unpaid_as_ready(database):
    order(database, "old-paid", created=NOW - timedelta(days=100))
    order(database, "review", "payment_review")
    order(database, "unpaid", "awaiting_payment")
    result = database.execute(queries.attention_query()).mappings().one()
    assert result["awaiting_preparation"] == result["payment_reviews"] == 1
    assert result["pending_decisions"] == 0


def test_decisions_and_procurement_separate_gross_sales_and_current_work(database):
    for identifier, decision, stage, fulfilment, refund in [
        ("decision", "pending", None, "unfulfilled", None),
        ("accepted", "accepted", "pending", "unfulfilled", None),
        ("hold", "accepted", "on_hold", "processing", None),
        ("ready", "accepted", "packaged", "processing", None),
        ("local", "not_required", None, "processing", None),
        ("declined", "declined", None, "unfulfilled", "manual"),
        ("sent", "declined", None, "unfulfilled", "confirmed"),
    ]:
        order(database, identifier)
        receipt(database, identifier, identifier, amount="110.00")
        database.execute(Order.__table__.update().where(Order.id == identifier).values(
            acceptance_status=decision, procurement_status=stage, fulfilment_status=fulfilment, refund_status=refund,
        ))
        database.execute(OrderItem.__table__.insert().values(
            id=identifier, order_id=identifier, product_id=None, snapshot={"name": "Ring"},
            quantity=1, unit_price=100, position=0,
        ))
    sales = database.execute(queries.sales_query(cohort())).mappings().one()
    assert dict(sales) == {"amount": 770, "count": 7, "sales": 440, "accepted": 4}
    assert database.execute(queries.products_query(cohort())).mappings().one()["quantity"] == 4
    assert dict(database.execute(queries.attention_query()).mappings().one()) == {
        "pending_decisions": 1, "awaiting_preparation": 1, "payment_reviews": 0,
        "ready_to_dispatch": 2, "inspection_holds": 1, "refund_follow_up": 1,
    }
