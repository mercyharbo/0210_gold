from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from sqlalchemy import select

from app.core.errors import AppError
from app.modules.customers.models.account import Notification
from app.modules.orders.services.acceptance import decide
from app.modules.orders.schemas.acceptance import AcceptanceBody
from app.modules.orders.services.orders import order_data
from app.modules.payments.models.payments import PaymentAudit
from app.modules.payments.models.refunds import Refund
from app.modules.payments.services import refunds, webhook_payments
from app.modules.checkout.docs.commerce_examples import EVENT
from test_order_acceptance import paid


def evidence(reference, status="processing", **changes):
    return {"charge_id": "ch_test", "refund_id": "rfnd_test", "reference": reference,
            "currency": "NGN", "status": status, "requested_amount": "100.000",
            "refunded_amount": "100" if status == "success" else None, "fee_bearer": "org"} | changes


@pytest.fixture
async def case(paid, monkeypatch):
    db, session, order = paid
    db.add(PaymentAudit(order_id=order.id, charge_id="ch_test", kind="payment_received", amount=100, currency="NGN"))
    await decide(session, order.id, AcceptanceBody(decision="declined", note="Unavailable"), "merchant")
    payment = {"payment_id": "ch_test", "status": "succeeded", "currency": "NGN", "amount": "100.00",
               "is_refundable": True, "payment_method": "NGN_CARD"}
    monkeypatch.setattr(refunds.provider, "payment", AsyncMock(return_value=payment))
    monkeypatch.setattr(refunds.provider, "submit", AsyncMock(side_effect=lambda charge, ref: evidence(ref)))
    monkeypatch.setattr(refunds.provider, "retrieve", AsyncMock())
    return db, session, order, payment


async def test_submit_duplicate_webhook_and_confirmation(case, monkeypatch):
    db, session, order, _ = case
    order.guest_session_id = None
    order.customer_id = "buyer"
    first = await refunds.start(session, order.id, None, "admin")
    assert first.status == "processing"
    assert await refunds.start(session, order.id, None, "other") == first
    refunds.provider.submit.assert_awaited_once()
    ref = str(first.attempt_id)
    event = {**EVENT, "type": "refund.paid", "data": evidence(ref, "success")}
    monkeypatch.setattr(webhook_payments, "verify_webhook", lambda *_: event)
    monkeypatch.setattr(webhook_payments, "advisory", AsyncMock())
    monkeypatch.setattr(webhook_payments.get_settings(), "bachs_organization_id", EVENT["organization_id"])
    refunds.provider.retrieve.return_value = evidence(ref, "success")
    assert (await webhook_payments.process_webhook(session, b"fixture", {}))["outcome"] == "refund_confirmed"
    assert (await webhook_payments.process_webhook(session, b"fixture", {}))["outcome"] == "duplicate"
    event.update(id="evt_delayed", type="refund.created")
    refunds.provider.retrieve.return_value = evidence(ref)
    await webhook_payments.process_webhook(session, b"delayed", {})
    public = await order_data(session, order)
    assert public.refund_status == "confirmed" and public.status == "paid" and not public.refund_required
    assert "rfnd_test" not in public.model_dump_json()
    assert db.query(PaymentAudit).filter_by(kind="refund_confirmed").count() == 1
    messages = db.query(Notification).filter_by(recipient_id="buyer", audience="customer", kind="refund").all()
    assert sorted(item.message for item in messages) == [
        "Bachs has sent your full refund. Your bank may take time to post it.", "Your refund is being processed."]
    assert all(item.resource_id == order.id for item in messages)


@pytest.mark.parametrize("change", [{"currency": "USD"}, {"requested_amount": "90"}, {"refunded_amount": "99"},
                                     {"fee_bearer": "customer"}, {"status": "unknown"}])
async def test_insufficient_evidence_remains_open(case, change):
    db, session, order, _ = case
    first = await refunds.start(session, order.id, None, "admin")
    refunds.provider.retrieve.return_value = evidence(str(first.attempt_id), "success") | change
    assert (await refunds.reconcile(session, order.id, None, "admin")).status == "review"
    assert (await order_data(session, order)).refund_required


async def test_manual_queue_never_submits(case):
    db, session, order, payment = case
    payment.update(payment_method="NGN_BANK_TRANSFER", is_refundable=False)
    for _ in range(2):
        assert (await refunds.start(session, order.id, None, "admin")).status == "manual"
    assert (await order_data(session, order)).refund_required
    assert not db.scalar(select(Refund))
    refunds.provider.submit.assert_not_awaited()


async def test_unknown_never_resends_and_requires_matching_evidence(case):
    db, session, order, _ = case
    refunds.provider.submit.side_effect = AppError(code="TIMEOUT", message="Unavailable", status_code=503)
    first = await refunds.start(session, order.id, None, "admin")
    assert first.status == "review"
    await refunds.start(session, order.id, first.attempt_id, "admin")
    refunds.provider.submit.assert_awaited_once()
    refunds.provider.retrieve.return_value = evidence(str(uuid4()), "success")
    with pytest.raises(AppError, match="does not match"):
        await refunds.reconcile(session, order.id, "rfnd_test", "admin")
    refunds.provider.retrieve.return_value = evidence(str(first.attempt_id), "success")
    assert (await refunds.reconcile(session, order.id, "rfnd_test", "admin")).status == "confirmed"


async def test_retry_requires_failed_attempt_id(case):
    db, session, order, _ = case
    first = await refunds.start(session, order.id, None, "admin")
    refunds.provider.retrieve.return_value = evidence(str(first.attempt_id), "failed")
    assert (await refunds.reconcile(session, order.id, None, "admin")).status == "failed"
    await refunds.start(session, order.id, None, "admin")
    refunds.provider.submit.assert_awaited_once()
    refunds.provider.submit.side_effect = lambda charge, ref: evidence(ref, refund_id="rfnd_second")
    second = await refunds.start(session, order.id, first.attempt_id, "admin")
    assert second.attempt_id != first.attempt_id and second.status == "processing"
    delayed = await refunds.apply(session, order.id, str(first.attempt_id), evidence(str(first.attempt_id), "success"))
    assert delayed == second
    await refunds.start(session, order.id, first.attempt_id, "admin")
    assert refunds.provider.submit.await_count == 2


async def test_ineligible_or_mismatched_payment_cannot_submit(case):
    db, session, order, payment = case
    payment["is_refundable"] = False
    assert (await refunds.start(session, order.id, None, "admin")).status == "review"
    payment.update(amount="99", is_refundable=True)
    with pytest.raises(AppError, match="could not be verified"):
        await refunds.start(session, order.id, None, "admin")
    refunds.provider.submit.assert_not_awaited()
