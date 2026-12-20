from copy import deepcopy
from decimal import Decimal
from uuid import uuid4

import pytest
from pydantic import TypeAdapter

from app.core.errors import AppError
from app.modules.checkout.docs.commerce_examples import LINE
from app.modules.fulfilment.docs.procurement import EXAMPLES
from app.modules.fulfilment.models.procurement import ProcurementEvent
from app.modules.fulfilment.schemas.operations import TransitionBody
from app.modules.fulfilment.schemas.procurement import Action
from app.modules.fulfilment.services.fulfilment import transition
from app.modules.fulfilment.services.procurement import advance, load
from app.modules.orders.models.commerce import Order, OrderItem
from app.modules.orders.schemas.acceptance import AcceptanceBody
from app.modules.orders.services.acceptance import decide
from app.modules.orders.services.orders import order_data
from test_order_acceptance import paid

SHIP = TransitionBody(status="shipped", carrier="Courier", tracking_reference="OUT-001")


def action(name, **changes):
    return TypeAdapter(Action).validate_python(EXAMPLES[name]["value"] | changes)


@pytest.fixture
async def mixed(paid):
    db, session, order = paid
    for position, snapshot in enumerate([
        {**LINE, "availability_mode": "supplier", "karat": "18k", "weight_grams": "2.125"},
        {**LINE, "availability_mode": "owned_stock"},
    ]):
        db.add(OrderItem(order_id=order.id, quantity=1, unit_price=50, position=position, snapshot=snapshot))
    db.flush()
    accepted = await decide(session, order.id, AcceptanceBody(decision="accepted", note="Available"), "staff")
    assert accepted.procurement_status == "pending"
    await transition(session, [order.id], TransitionBody(status="processing"), "staff")
    return db, session, order


async def test_procurement_uses_saved_variant_selection(paid):
    db, session, order = paid
    identifier = uuid4()
    snapshot = {**LINE, "availability_mode": "supplier", "variant_id": str(identifier),
                "variant_sku": "0210-PD-0001-01", "size": "7.5", "color": "gold"}
    db.add(OrderItem(order_id=order.id, quantity=1, unit_price=50, position=0, snapshot=snapshot))
    db.flush()
    await decide(session, order.id, AcceptanceBody(decision="accepted", note="Available"), "staff")
    _, lines, _ = await load(session, order.id)
    assert lines[0].variant_id == identifier and lines[0].variant_sku == snapshot["variant_sku"]
    assert lines[0].size == "7.5" and lines[0].color == "gold"


async def receive(session, order):
    for step in ("ordered", "supplier_paid", "in_transit", "received"):
        await advance(session, order.id, action(step), f"record-{step}", "staff")


@pytest.mark.parametrize("change", [{"karat": "22k"}, {"weight_grams": "2.124"}, {"design_matches": False}, {}])
async def test_inspection_hold_correction_dispatch_and_privacy(mixed, change):
    db, session, order = mixed
    await receive(session, order)
    body = deepcopy(EXAMPLES["inspect"]["value"])
    if change:
        body["lines"][0]["pieces"][0].update(change)
    else:
        body["lines"][0]["pieces"].clear()
    check = TypeAdapter(Action).validate_python(body)
    held = await advance(session, order.id, check, "inspection-one", "staff")
    assert held.status == "on_hold" and len(held.lines) == 1
    assert held.history[1].details.amount == Decimal("1200.00")
    with pytest.raises(AppError, match="next supplier"):
        await advance(session, order.id, action("packaged"), "packaged", "staff")
    with pytest.raises(AppError, match="before dispatch"):
        await transition(session, [order.id], SHIP, "staff")
    passed = await advance(session, order.id, action("inspect"), "inspection-two", "inspector")
    assert passed.status == "inspected" and passed.history[-2].status == "on_hold"
    with pytest.raises(AppError, match="before dispatch"):
        await transition(session, [order.id], SHIP, "staff")
    await advance(session, order.id, action("packaged"), "packaged", "staff")
    await transition(session, [order.id], SHIP, "staff")
    public = await order_data(session, order)
    assert public.status == "paid" and public.total == 100 and public.tracking_reference == "OUT-001"
    for private in ("TX-012", "AWB-012", "inspector", "procurement_status"):
        assert private not in public.model_dump_json()


async def test_retry_and_payment_boundary(mixed):
    db, session, order = mixed
    await advance(session, order.id, action("ordered"), "order-key", "staff")
    replay = await advance(session, order.id, action("ordered"), "order-key", "other")
    assert replay.history[0].actor_id == "staff" and db.query(ProcurementEvent).count() == 1
    with pytest.raises(AppError, match="different procurement"):
        await advance(session, order.id, action("supplier_paid"), "order-key", "staff")
    order.status = "payment_review"
    db.flush()
    with pytest.raises(AppError, match="accepted paid"):
        await advance(session, order.id, action("supplier_paid"), "payment-key", "staff")


async def test_bulk_dispatch_atomic_and_owned_stock_unaffected(mixed):
    db, session, order = mixed
    owned = Order(id=str(uuid4()), customer_id="fixture", quote_id="other", request_key="other",
                  request_hash="other", customer_email=order.customer_email, shipping=order.shipping,
                  subtotal=100, delivery=0, total=100, expires_at=order.expires_at, status="paid",
                  acceptance_status="accepted", fulfilment_status="processing")
    db.add(owned)
    db.flush()
    with pytest.raises(AppError, match="before dispatch"):
        await transition(session, [owned.id, order.id], SHIP, "staff")
    assert owned.fulfilment_status == "processing"
    with pytest.raises(AppError, match="no supplier workflow"):
        await advance(session, owned.id, action("ordered"), "order-key", "staff")
    await transition(session, [owned.id], SHIP, "staff")
    assert owned.fulfilment_status == "shipped"


async def test_inspection_rejects_duplicate_and_owned_positions(mixed):
    db, session, order = mixed
    await receive(session, order)
    for positions in ([0, 0], [1], [0, 1]):
        body = action("inspect", lines=[{"position": n, "pieces": []} for n in positions])
        with pytest.raises(AppError) as exc:
            await advance(session, order.id, body, "inspection", "staff")
        assert exc.value.status_code == 422
    assert order.procurement_status == "received"


async def test_each_piece_must_match_even_if_combined_weight_matches(mixed):
    db, session, order = mixed
    line = db.query(OrderItem).filter_by(order_id=order.id, position=0).one()
    line.quantity = 2
    db.flush()
    await receive(session, order)
    for index, weights in enumerate([["2.100", "2.150"], ["2.125", "2.125"]]):
        pieces = [{"design_matches": True, "karat": "18k", "weight_grams": grams} for grams in weights]
        inspection = action("inspect", lines=[{"position": 0, "pieces": pieces}])
        report = await advance(session, order.id, inspection, f"inspection-{index}", "staff")
        assert report.status == ("inspected" if index else "on_hold")
