from copy import deepcopy
from datetime import timedelta
from unittest.mock import AsyncMock
import pytest
from app.core.errors import AppError
from app.modules.checkout.docs.commerce_examples import ORDER, SHIPPING
from app.modules.fulfilment.schemas.operations import TransitionBody
from app.modules.fulfilment.services.fulfilment import transition
from app.modules.orders.models.acceptance import OrderAcceptance
from app.modules.orders.models.commerce import Order
from app.modules.orders.schemas.acceptance import AcceptanceBody
from app.modules.orders.services import acceptance
from app.modules.orders.services.orders import order_data
from gold_harness import fixture, NOW


@pytest.fixture
def paid():
    engine, db, session, product = fixture()
    order = Order(id=ORDER["id"], guest_session_id="guest-fixture", quote_id="quote-fixture",
                  request_key="fixture-key", request_hash="fixture", customer_email="ada@example.test",
                  shipping=deepcopy(SHIPPING), subtotal=100, delivery=0, total=100,
                  status="paid", acceptance_status="pending", expires_at=NOW + timedelta(minutes=30))
    db.add(order)
    db.commit()
    yield db, session, order
    db.close()
    engine.dispose()


@pytest.mark.asyncio
async def test_decision_is_audited_idempotent_private_and_required_before_delivery(paid):
    db, session, order = paid
    body = AcceptanceBody(decision="accepted", note="Supplier confirmed design, karat and gram weight.")
    with pytest.raises(AppError) as error:
        await transition(session, [order.id], TransitionBody(status="processing"), "admin")
    assert error.value.code == "ORDER_NOT_ACCEPTED"
    result = await acceptance.decide(session, order.id, body, "admin")
    assert result.status == "paid" and result.acceptance_status == "accepted"
    assert result.acceptance.actor_id == "admin" and result.acceptance.note == body.note
    await acceptance.decide(session, order.id, body, "another-admin")
    assert db.query(OrderAcceptance).count() == 1
    assert db.query(OrderAcceptance).one().actor_id == "admin"
    public = await order_data(session, order)
    assert "acceptance" not in public.model_dump() and body.note not in public.model_dump_json()
    await transition(session, [order.id], TransitionBody(status="processing"), "admin")
    assert order.fulfilment_status == "processing"
    for changed in (body.model_copy(update={"decision": "declined"}), body.model_copy(update={"note": "Other"})):
        with pytest.raises(AppError) as error:
            await acceptance.decide(session, order.id, changed, "admin")
        assert error.value.code == "ACCEPTANCE_CONFLICT"


@pytest.mark.asyncio
async def test_decline_requires_refund_followup_without_marking_refunded_or_restocking(paid):
    db, session, order = paid
    result = await acceptance.decide(session, order.id, AcceptanceBody(decision="declined", note="Unavailable."), "admin")
    assert result.refund_required and result.status == "paid" and result.total == 100
    assert order.fulfilment_status == "unfulfilled"
    assert (await order_data(session, order)).refund_required
    with pytest.raises(AppError) as error:
        await transition(session, [order.id], TransitionBody(status="processing"), "admin")
    assert error.value.code == "ORDER_NOT_ACCEPTED"


@pytest.mark.asyncio
@pytest.mark.parametrize("status", ["awaiting_payment", "payment_review", "cancelled", "expired"])
async def test_unverified_or_unpaid_orders_cannot_be_decided(paid, status):
    db, session, order = paid
    order.status = status
    db.flush()
    with pytest.raises(AppError) as error:
        await acceptance.decide(session, order.id, AcceptanceBody(decision="accepted", note="Confirmed."), "admin")
    assert error.value.code == "ORDER_NOT_PAID"
    assert db.query(OrderAcceptance).count() == 0
    assert order.acceptance_status == "pending"


@pytest.mark.asyncio
async def test_legacy_orders_keep_delivery_but_cannot_acquire_new_decision(paid):
    db, session, order = paid
    order.acceptance_status = "not_required"
    db.flush()
    with pytest.raises(AppError) as error:
        await acceptance.decide(session, order.id, AcceptanceBody(decision="declined", note="Unavailable."), "admin")
    assert error.value.code == "ACCEPTANCE_CONFLICT"
    await transition(session, [order.id], TransitionBody(status="processing"), "admin")
    assert order.fulfilment_status == "processing"


@pytest.mark.asyncio
async def test_account_decision_notification_emitted_once_without_private_note(paid, monkeypatch):
    db, session, order = paid
    order.customer_id, order.guest_session_id = "account", None
    db.flush()
    emit = AsyncMock()
    monkeypatch.setattr(acceptance, "emit", emit)
    body = AcceptanceBody(decision="declined", note="Private vendor sourcing detail.")
    await acceptance.decide(session, order.id, body, "admin")
    await acceptance.decide(session, order.id, body, "admin")
    emit.assert_awaited_once()
    assert body.note not in str(emit.await_args)
    assert "refund" in str(emit.await_args)
