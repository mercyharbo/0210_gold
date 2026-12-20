import asyncio
from datetime import timedelta
import json
from uuid import uuid4

import httpx
from pydantic import SecretStr
import pytest
from sqlalchemy import select

from app.core.config import get_settings
from app.modules.notifications.models import OrderEmail
from app.modules.notifications.services.delivery import claim, process_one, submit
from app.modules.notifications.services.order_email import enqueue
from app.modules.orders.models.commerce import Order
from app.modules.orders.services.commerce_common import now
from app.modules.orders.schemas.acceptance import AcceptanceBody
from app.modules.orders.services.acceptance import decide
from app.modules.payments.services.refund_records import record
from test_commerce_payments import deliver, event, start
from test_order_acceptance import paid


@pytest.fixture
def settings(monkeypatch):
    config = get_settings()
    monkeypatch.setattr(config, "order_email_enabled", True)
    monkeypatch.setattr(config, "order_email_admin", "owner@example.invalid")
    monkeypatch.setattr(config, "order_email_from", "orders@example.invalid")
    monkeypatch.setattr(config, "resend_api_key", SecretStr("test-only"))
    return config


@pytest.mark.asyncio
async def test_guest_decline_and_refund_only_confirm_after_evidence(paid, settings):
    db, session, order = paid
    await decide(session, order.id, AcceptanceBody(decision="declined", note="Private reason"), "staff")
    await record(session, order, None, "manual")
    assert {row.event for row in db.query(OrderEmail)} == {"declined", "admin_declined", "admin_refund_manual"}
    await record(session, order, None, "confirmed")
    await record(session, order, None, "confirmed")
    assert db.query(OrderEmail).filter_by(event="refund_confirmed").count() == 1


@pytest.mark.asyncio
async def test_guest_fulfilment_only_queues_once_and_keeps_notes_private(paid, settings):
    from app.modules.fulfilment.schemas.operations import TransitionBody
    from app.modules.fulfilment.services.fulfilment import transition
    from app.modules.notifications.services.order_email import message, relevant

    db, session, order = paid
    await decide(session, order.id, AcceptanceBody(decision="accepted", note="Private note"), "staff")
    for status in ("processing", "processing", "shipped", "delivered"):
        tracking = {"carrier": "Test", "tracking_reference": "private"} if status == "shipped" else {}
        await transition(session, [order.id], TransitionBody(status=status, **tracking), "staff")
    events = [row.event for row in db.query(OrderEmail)]
    assert sorted(events) == ["accepted", "delivered", "processing", "shipped"]
    assert [event for event in events if relevant(order, event)] == ["delivered"]
    email = message(order, "delivered", settings)
    assert email["to"] == [order.customer_email] and "private" not in str(email).lower()


@pytest.mark.asyncio
async def test_provider_failure_classification(settings):
    for code, expected in [(401, "failed"), (422, "failed"), (429, "retry"), (503, "retry"),
                           (409, "review"), (200, "retry")]:
        async with httpx.AsyncClient(transport=httpx.MockTransport(
                lambda request: httpx.Response(code, json={"error": "private"}))) as client:
            state, reason, _ = await submit(client, "sample", {"to": ["one@example.invalid"]}, settings.resend_api_key)
            assert state == expected and "private" not in reason


def test_outbox_retries_and_concurrent_claims(commerce, settings):
    h = commerce
    order, attempt = start(h, h.order())
    payload = event(attempt, order["total"])
    deliver(h, payload)
    deliver(h, payload)
    calls = []
    provider = str(uuid4())

    def respond(request):
        calls.append((request.headers["Idempotency-Key"], json.loads(request.content)))
        if len(calls) == 1:
            raise httpx.ReadTimeout("sensitive detail")
        return httpx.Response(200, json={"id": provider})

    async def scenario():
        async with h.factory() as db:
            rows = (await db.scalars(select(OrderEmail).where(OrderEmail.order_id == order["id"]))).all()
            assert sorted(row.event for row in rows) == ["admin_paid", "paid"]
            admin = next(row for row in rows if row.event == "admin_paid")
            admin.due_at = now() + timedelta(hours=1)
            await db.commit()
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            async def run():
                return await process_one(h.factory, client, settings)

            assert await run() == "retry"
            assert await run() is None
            async with h.factory.begin() as db:
                row = await db.scalar(select(OrderEmail).where(OrderEmail.order_id == order["id"], OrderEmail.event == "paid"))
                assert row.history[0]["result"] == "network_error"
                assert "sensitive" not in str(row.history)
                row.due_at = now() - timedelta(seconds=1)
            results = await asyncio.gather(run(), run())
            assert set(results) == {None, "submitted"}
            assert calls[0] == calls[1]
            assert calls[0][1]["to"] == [h.customer.email]
            assert "shipping" not in str(calls)
            async with h.factory.begin() as db:
                saved = await db.get(OrderEmail, row.id)
                assert saved.provider_id == provider and len(saved.history) == 2
                staff = await db.get(OrderEmail, admin.id)
                staff.due_at = now()
            assert await run() == "submitted"
            assert calls[-1][1]["to"] == [settings.order_email_admin]
            assert calls[-1][0] != calls[0][0]

    h.run(scenario())


def test_replayed_charge_after_enabling_email_does_not_backfill(commerce, settings):
    settings.order_email_enabled = False
    order, attempt = start(commerce, commerce.order())
    payload = event(attempt, order["total"])
    deliver(commerce, payload)
    settings.order_email_enabled = True
    deliver(commerce, {**payload, "id": f"evt_{uuid4()}"})

    async def check():
        async with commerce.factory() as db:
            assert await db.scalar(select(OrderEmail).where(OrderEmail.order_id == order["id"])) is None

    commerce.run(check())


def test_rollback_disabled_and_abandoned_worker(commerce, settings):
    h = commerce
    identifier = h.order()["id"]

    async def scenario():
        async with h.factory() as db:
            order = await db.get(Order, identifier)
            settings.order_email_enabled = False
            await enqueue(db, order, "paid")
            settings.order_email_enabled = True
            assert await db.scalar(select(OrderEmail).where(OrderEmail.order_id == identifier)) is None
            await enqueue(db, order, "paid")
            await db.rollback()
            assert await db.scalar(select(OrderEmail).where(OrderEmail.order_id == identifier)) is None
            order = await db.get(Order, identifier)
            await enqueue(db, order, "accepted")
            await db.commit()
        assert await claim(h.factory, settings) == "superseded"
        async with h.factory.begin() as db:
            order = await db.get(Order, identifier)
            await enqueue(db, order, "paid")
            row = await db.scalar(select(OrderEmail).where(OrderEmail.order_id == identifier, OrderEmail.event == "paid"))
            row.created_at = now() - timedelta(hours=24)
            row.history = [{"result": "sending"}]
            row.state = "sending"
        assert await claim(h.factory, settings) == "review"

    h.run(scenario())
