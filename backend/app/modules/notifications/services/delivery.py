"""Short database transactions around a bounded provider call."""
import asyncio
from datetime import timedelta
import re
from uuid import UUID

import httpx
from sqlalchemy import select

from app.modules.notifications.models import OrderEmail
from app.modules.notifications.services.order_email import message, relevant
from app.modules.orders.models.commerce import Order
from app.modules.orders.services.commerce_common import now

DELAYS = (60, 300, 1800, 7200)
ACTIVE = ("queued", "retry", "sending")
MAX_AGE = timedelta(hours=23)


def mailbox(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+", value))


async def submit(client, identifier, payload, secret):
    if not mailbox(payload["to"][0]):
        return "failed", "invalid_address", None
    try:
        async with asyncio.timeout(15):
            response = await client.post("https://api.resend.com/emails", json=payload, headers={
                "Authorization": f"Bearer {secret.get_secret_value()}", "Idempotency-Key": f"order/{identifier}"})
        code = response.status_code
        if response.is_success:
            return "submitted", "accepted", str(UUID(response.json()["id"]))
        if code == 409:
            if response.json().get("name") == "concurrent_idempotent_requests":
                return "retry", "concurrent_request", None
            return "review", "provider_conflict", None
        if code in (408, 429) or code >= 500:
            return "retry", f"http_{code}", None
        return "failed", f"http_{code}", None
    except (httpx.RequestError, TimeoutError):
        return "retry", "network_error", None
    except (KeyError, TypeError, ValueError, AttributeError):
        return "retry", "unexpected_response", None


async def claim(factory, settings):
    async with factory.begin() as db:
        row = await db.scalar(select(OrderEmail).where(OrderEmail.state.in_(ACTIVE), OrderEmail.due_at <= now())
                              .order_by(OrderEmail.due_at, OrderEmail.id).limit(1).with_for_update(skip_locked=True))
        if row is None:
            return None
        timestamp = now()
        if row.state == "sending":
            row.history = [*row.history[:-1], {**row.history[-1], "result": "lease_expired"}]
        if timestamp >= row.created_at + MAX_AGE or len(row.history) > len(DELAYS):
            row.state = "review"
            return "review"
        order = await db.get(Order, row.order_id)
        if not relevant(order, row.event):
            row.state = "superseded"
            return "superseded"
        row.state = "sending"
        row.due_at = timestamp + timedelta(minutes=2)
        row.history = [*row.history, {"at": timestamp.isoformat(), "result": "sending"}]
        return row.id, len(row.history), message(order, row.event, settings)


async def process_one(factory, client, settings):
    if not settings.order_email_enabled:
        return None
    job = await claim(factory, settings)
    if job is None or isinstance(job, str):
        return job
    identifier, number, payload = job
    state, reason, provider_id = await submit(client, identifier, payload, settings.resend_api_key)
    async with factory.begin() as db:
        row = await db.get(OrderEmail, identifier, with_for_update=True)
        if row.state != "sending" or len(row.history) != number:
            return "lease_lost"
        timestamp = now()
        row.history = [*row.history[:-1], {**row.history[-1], "result": reason, "finished": timestamp.isoformat()}]
        if state == "retry":
            if number > len(DELAYS):
                state = "review"
            else:
                row.due_at = timestamp + timedelta(seconds=DELAYS[number - 1])
                if row.due_at >= row.created_at + MAX_AGE:
                    state = "review"
        row.provider_id = provider_id
        row.state = state
        return state
