"""Customer-facing history must preserve order decisions and ownership across pages."""
from app.modules.orders.models.commerce import Order


def test_order_history_decisions_and_pagination(commerce):
    pending, accepted, declined = (commerce.order() for _ in range(3))
    commerce.edit(Order, pending["id"], status="paid", acceptance_status="pending")
    commerce.edit(Order, accepted["id"], status="paid", acceptance_status="accepted", fulfilment_status="shipped")
    commerce.edit(Order, declined["id"], status="paid", acceptance_status="declined", refund_status="manual")

    first = commerce.call("GET", "orders?page=1&page_size=2")["data"]
    second = commerce.call("GET", "orders?page=2&page_size=2")["data"]
    assert first["total"] == second["total"] == 3
    rows = first["items"] + second["items"]
    assert [row["id"] for row in rows] == [declined["id"], accepted["id"], pending["id"]]
    assert all(row["checkout_type"] == "signed_in" for row in rows)
    assert rows[0]["refund_status"] == "manual" and rows[0]["acceptance_status"] == "declined"
    assert rows[1]["fulfilment_status"] == "shipped" and rows[1]["acceptance_status"] == "accepted"
    assert rows[2]["acceptance_status"] == "pending" and rows[2]["total"] == pending["total"]

    commerce.activate(commerce.other)
    assert commerce.call("GET", "orders")["data"]["total"] == 0
