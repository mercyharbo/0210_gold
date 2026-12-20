from datetime import timedelta

import pytest
from sqlalchemy import event

from app.modules.orders.models.commerce import Order
from app.modules.identity.models.profile import Profile
from app.modules.customers.services import customer_directory as directory
from gold_harness import NOW, fixture


@pytest.mark.asyncio
async def test_metrics_and_filtered_pages(monkeypatch):
    engine, db, session, _ = fixture()
    monkeypatch.setattr(directory, "now", lambda: NOW)
    try:
        assert not any((await directory.customer_metrics(session)).values())
        for key, name, age in [("a", "Ada 100%_", 30), ("b", "Ben", 31),
                               ("c", "Chris", 1), ("admin", "Team", 0)]:
            db.add(Profile(id=key, name=name, email=f"{key}@example.com",
                           role="admin" if key == "admin" else "customer",
                           created_at=NOW - timedelta(days=age)))
        for i, key in enumerate(["a", "a", "b", "c", None, "admin"]):
            db.add(Order(customer_id=key, guest_session_id=None if key else "guest",
                         quote_id=str(i), request_key=str(i), request_hash="hash",
                         customer_email="a@example.com", shipping={}, subtotal=90, delivery=10,
                         total=100, expires_at=NOW, status="cancelled" if key == "c" else "paid"))
        db.commit()
        assert dict(await directory.customer_metrics(session)) == {
            "total_customers": 3, "new_customers": 2, "paying_customers": 2, "repeat_buyers": 1,
        }
        queries = []
        event.listen(engine, "before_cursor_execute", lambda *args: queries.append(args[2]))

        async def listing(buyer="all", q=None, sort="paid_total", direction="desc", page=1, size=24):
            return await directory.customer_page(session, page, size, q, buyer, sort, direction)

        data = await listing()
        assert len(queries) == 2
        assert [item.paid_total for item in data["items"]] == ["200.00", "100.00", "0.00"]
        assert data["items"][2].order_count == 1
        assert (await listing("repeat", "100%_"))["total"] == 1
        assert (await listing("once", "ADA"))["total"] == 0
        assert (await listing("unpaid"))["items"][0].profile.id == "c"
        assert (await listing("paying", page=2, size=1))["items"][0].profile.id == "b"
        assert (await listing(sort="name", direction="asc"))["items"][0].profile.id == "a"
        assert (await listing(sort="joined"))["items"][0].profile.id == "c"
        assert (await listing(sort="orders"))["items"][0].profile.id == "a"
        assert (await listing(sort="paid_orders", page=2))["items"] == []
    finally:
        db.close()
        engine.dispose()
