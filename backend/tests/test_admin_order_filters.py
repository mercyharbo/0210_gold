from datetime import date, datetime, timedelta, timezone

import pytest

from app.core.errors import AppError
from app.modules.orders.models.commerce import Order
from app.modules.orders.services.admin_order_filters import order_query, order_sort
from test_overview_queries import NOW, database, order  # Disposable SQLite fixtures only.


def ids(db, **filters):
    query = order_query(NOW, **filters)
    return list(db.scalars(query.with_only_columns(Order.id).order_by(*order_sort("newest"))))


def test_filters_combine_with_paid_delivery_and_guest_ownership(database):
    order(database, "paid-guest", guest=True)
    order(database, "paid-account")
    order(database, "pending-guest", status="awaiting_payment", guest=True)
    database.execute(Order.__table__.update().where(Order.id == "paid-guest").values(fulfilment_status="shipped"))
    assert ids(database, checkout_type="guest") == ["paid-guest", "pending-guest"]
    assert ids(database, checkout_type="signed_in") == ["paid-account"]
    assert ids(database, fulfilment_status="unfulfilled") == ["paid-account"]
    assert ids(database, fulfilment_status="shipped", checkout_type="guest", status="paid") == ["paid-guest"]
    assert ids(database, fulfilment_status="shipped", checkout_type="signed_in") == []
    assert ids(database, customer_id="account", checkout_type="guest") == []


def test_search_matches_reference_actual_shipping_name_and_email_literally(database):
    order(database, "reference-a")
    order(database, "reference-b")
    database.execute(Order.__table__.update().where(Order.id == "reference-a").values(
        shipping={"name": "Ada James"}, customer_email="ada_100%@example.test"))
    assert ids(database, q="  ADA JAMES  ") == ["reference-a"]
    assert ids(database, q="REFERENCE-B") == ["reference-b"]
    assert ids(database, q="_100%") == ["reference-a"]
    assert ids(database, q="%") == ["reference-a"]
    assert ids(database, q="does-not-exist") == []
    assert ids(database, q="   ") == ["reference-a", "reference-b"]


def test_date_range_is_inclusive_lagos_and_effective_expiry_preserved(database):
    start = datetime(2026, 12, 2, 23, tzinfo=timezone.utc)
    for identifier, instant in [("before", start - timedelta(microseconds=1)), ("start", start),
                                ("last", start + timedelta(days=1, microseconds=-1)), ("after", start + timedelta(days=1))]:
        order(database, identifier, status="awaiting_payment", created=instant)
    database.execute(Order.__table__.update().values(expires_at=NOW))
    dates = {"date_from": date(2026, 12, 3), "date_to": date(2026, 12, 3)}
    assert ids(database, **dates, status="expired") == ["last", "start"]
    assert ids(database, **dates, status="awaiting_payment") == []


def test_reversed_and_calendar_overflow_ranges_are_safe_field_errors():
    for filters in [dict(date_from=date(2026, 12, 4), date_to=date(2026, 12, 3)),
                    dict(date_to=date.max), dict(date_from=date.min)]:
        with pytest.raises(AppError) as failure:
            order_query(NOW, **filters)
        assert failure.value.status_code == 422
        assert failure.value.code == "INVALID_DATE_RANGE"
        assert next(iter(failure.value.field_errors)).startswith("query.date_")


def test_amount_sorting_is_numeric_with_stable_ties_and_pagination(database):
    for identifier, amount in [("a", 9), ("b", 100), ("c", 9)]:
        order(database, identifier)
        database.execute(Order.__table__.update().where(Order.id == identifier).values(total=amount))
    query = order_query(NOW).with_only_columns(Order.id)
    assert list(database.scalars(query.order_by(*order_sort("total_asc")))) == ["a", "c", "b"]
    assert list(database.scalars(query.order_by(*order_sort("total_desc")).offset(1).limit(2))) == ["a", "c"]
    assert list(database.scalars(query.order_by(*order_sort("oldest")))) == ["a", "b", "c"]


def test_acceptance_queue_combines_decision_with_verified_payment(database):
    for identifier, payment, decision in [("pending-paid", "paid", "pending"),
            ("pending-unpaid", "awaiting_payment", "pending"), ("accepted", "paid", "accepted")]:
        order(database, identifier, status=payment)
        database.execute(Order.__table__.update().where(Order.id == identifier).values(acceptance_status=decision))
    assert ids(database, status="paid", acceptance_status="pending") == ["pending-paid"]
