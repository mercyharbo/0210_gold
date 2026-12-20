"""Cancellation decisions use locked current rows, never customer-supplied payment flags."""
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from sqlalchemy.dialects import postgresql

from app.core.errors import AppError
from app.main import app
from app.modules.orders.services import orders
from app.modules.checkout.services.checkout_owner import CheckoutOwner
from app.modules.orders.services.commerce_common import now


def setup(monkeypatch, attempts, status="awaiting_payment"):
    row = SimpleNamespace(id="order", status=status, expires_at=now() + timedelta(minutes=5))
    monkeypatch.setattr(orders, "owned_order", AsyncMock(return_value=row))
    monkeypatch.setattr(orders, "lock_order_inventory", AsyncMock())
    monkeypatch.setattr(orders, "release_order", AsyncMock())
    monkeypatch.setattr(orders, "order_data", AsyncMock(side_effect=lambda _, order: {"status": order.status}))
    session = SimpleNamespace(scalars=AsyncMock(return_value=SimpleNamespace(all=lambda: attempts)),
        commit=AsyncMock(), add=lambda _: None)
    return row, session


@pytest.mark.asyncio
@pytest.mark.parametrize("status,checkout_id", [("pending", "session"), ("initiating", None),
    ("unknown", None), ("succeeded", "session"), ("expired", "session"), ("failed", "session")])
async def test_unresolved_or_session_bearing_payments_cannot_be_cancelled(monkeypatch, status, checkout_id):
    attempt = SimpleNamespace(status=status, checkout_id=checkout_id, checkout_url=None)
    row, session = setup(monkeypatch, [attempt])
    with pytest.raises(AppError) as error:
        await orders.cancel_order(session, row.id, CheckoutOwner(None, "guest"))
    assert error.value.code == "PAYMENT_CONFIRMATION_PENDING"
    orders.release_order.assert_not_awaited()
    session.commit.assert_not_awaited()
    assert row.status == "awaiting_payment"


@pytest.mark.asyncio
@pytest.mark.parametrize("attempts", [[], [SimpleNamespace(status="failed", checkout_id=None, checkout_url=None)]])
async def test_never_started_and_definitively_failed_initiations_remain_cancellable(monkeypatch, attempts):
    row, session = setup(monkeypatch, attempts)
    result = await orders.cancel_order(session, row.id, CheckoutOwner("customer", None))
    assert result["status"] == "cancelled"
    orders.release_order.assert_awaited_once_with(session, "order")
    session.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_payment_started_after_an_earlier_read_is_rechecked_under_locks(monkeypatch):
    row, session = setup(monkeypatch, [SimpleNamespace(status="unknown", checkout_id=None, checkout_url=None)])
    with pytest.raises(AppError):
        await orders.cancel_order(session, row.id, "owner")
    assert orders.owned_order.await_args_list[-1].kwargs["lock"] is True
    statement = session.scalars.await_args.args[0]
    assert "FOR UPDATE" in str(statement.compile(dialect=postgresql.dialect()))
    orders.release_order.assert_not_awaited()


@pytest.mark.asyncio
@pytest.mark.parametrize("status", ["paid", "payment_review"])
async def test_paid_and_review_states_are_never_cancellable(monkeypatch, status):
    row, session = setup(monkeypatch, [], status)
    with pytest.raises(AppError) as error:
        await orders.cancel_order(session, row.id, "owner")
    assert error.value.code == "ORDER_NOT_CANCELLABLE"
    orders.release_order.assert_not_awaited()


def test_swagger_includes_pending_cancellation_conflict():
    operation = app.openapi()["paths"]["/v1/orders/{identifier}/cancel"]["post"]
    example = operation["responses"]["409"]["content"]["application/json"]["examples"]["PAYMENT_CONFIRMATION_PENDING"]["value"]
    assert example["error"]["message"].startswith("Your payment may already be in progress.")
