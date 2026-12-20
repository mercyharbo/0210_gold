"""Real independent transactions, isolated schema and simulated provider only."""
import asyncio
from contextlib import AsyncExitStack
import os
from uuid import uuid4

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import OperationalError

from app.core.errors import AppError
from app.modules.catalog.models.catalog import Product
from app.modules.inventory.models.ledger import Movement
from app.modules.inventory.schemas.ledger import SaleBody
from app.modules.inventory.services import ledger
from app.modules.orders.models.commerce import Order, Reservation
from app.modules.payments.models.payments import PaymentAudit, WebhookEvent
from app.modules.payments.services import payment_effects
from test_commerce_payments import deliver, event, signed_request, start

pytestmark = pytest.mark.skipif(os.getenv("RUN_COMMERCE_DB_TESTS") != "local", reason="Local PostgreSQL only")


async def race(*jobs):
    async with asyncio.timeout(20):
        return await asyncio.gather(*jobs)


def submit(commerce, quote, key=None):
    return commerce.request("POST", "orders", {"quote_id": quote["id"]}, {"Idempotency-Key": key or str(uuid4())})


def count(commerce, model, **filters):
    async def read():
        async with commerce.factory() as session:
            return await session.scalar(select(func.count()).select_from(model).filter_by(**filters))
    return commerce.run(read())


def test_twelve_checkouts_compete_for_three_pieces(commerce):
    product = commerce.product(stock=3)
    quotes = [commerce.quote(product) for _ in range(12)]
    results = commerce.run(race(*(submit(commerce, quote) for quote in quotes)))
    assert sorted(r.status_code for r in results) == [201] * 3 + [409] * 9
    assert all(r.json()["error"]["code"] == "INSUFFICIENT_STOCK" for r in results if r.status_code == 409)
    assert count(commerce, Reservation, product_id=product, status="held") == 3
    assert commerce.value(Product, product, "stock") == 3


def test_repeated_order_key_creates_one_hold(commerce):
    product = commerce.product(stock=10)
    quote, key = commerce.quote(product), str(uuid4())
    results = commerce.run(race(*(submit(commerce, quote, key) for _ in range(8))))
    assert all(r.status_code == 201 for r in results)
    assert len({r.json()["data"]["id"] for r in results}) == 1
    assert count(commerce, Reservation, product_id=product) == 1


def test_staff_and_website_share_the_last_piece(commerce):
    product = commerce.product(stock=1)
    quote = commerce.quote(product)

    async def offline():
        async with commerce.factory() as session:
            body = SaleBody(item=dict(product_id=product, quantity=1), channel="offline",
                            availability_mode="owned_stock", amount=100, unit_price=200,
                            reference=str(uuid4()), receipt=str(uuid4()))
            try:
                await ledger.write(session, body, str(uuid4()), commerce.admin.id)
                return 201
            except AppError as error:
                assert error.code == "INSUFFICIENT_STOCK"
                return error.status_code

    results = commerce.run(race(submit(commerce, quote), *(offline() for _ in range(5))))
    assert sorted([results[0].status_code, *results[1:]]) == [201] + [409] * 5
    held = count(commerce, Reservation, product_id=product, status="held")
    assert held + count(commerce, Movement, product_id=product, kind="sale") == 1
    assert commerce.value(Product, product, "stock") == held


def test_concurrent_balance_collections_cannot_overpay(commerce):
    product = commerce.product(stock=2)
    commerce.activate(commerce.admin)
    body = dict(item=dict(product_id=product, quantity=1), channel="instagram",
                availability_mode="owned_stock", amount="100", unit_price="200",
                reference=str(uuid4()), receipt=str(uuid4()))
    sale = commerce.call("POST", "admin/inventory/sales", body, key=str(uuid4()))["data"]
    path = f"admin/inventory/sales/{sale['id']}/collections"
    requests = [commerce.request("POST", path, {"amount": "100", "receipt": str(uuid4())},
                                 {"Idempotency-Key": str(uuid4())}) for _ in range(6)]
    results = commerce.run(race(*requests))
    assert sorted(r.status_code for r in results) == [200] + [409] * 5
    assert all(r.json()["error"]["code"] == "BALANCE_CONFLICT" for r in results if r.status_code == 409)
    assert count(commerce, Movement, sale_id=sale["id"], kind="balance") == 1
    assert commerce.value(Product, product, "stock") == 1


def test_simultaneous_webhooks_same_charge(commerce):
    product = commerce.product(stock=1)
    order, attempt = start(commerce, commerce.order(product))
    payload = event(attempt, order["total"])
    events = [payload] * 4 + [dict(payload, id=f"evt_{uuid4()}") for _ in range(4)]
    responses = commerce.run(race(*(commerce.request("POST", "webhooks/bachs", **signed_request(item))
                                    for item in events)))
    assert all(r.status_code == 200 for r in responses)
    assert sorted(r.json()["data"]["outcome"] for r in responses) == ["applied"] + ["duplicate"] * 7
    assert count(commerce, PaymentAudit, order_id=order["id"], kind="payment_received") == 1
    assert count(commerce, Movement, order_id=order["id"]) == 1
    assert commerce.value(Product, product, "stock") == 0


def test_interrupted_payment_rolls_back_and_can_be_redelivered(commerce, monkeypatch):
    product = commerce.product(stock=1)
    order, attempt = start(commerce, commerce.order(product))
    payload = event(attempt, order["total"])
    consume = payment_effects.consume_order

    async def interrupt(session, *args):
        assert await consume(session, *args)
        await session.flush()
        raise OperationalError("simulated interruption", None, RuntimeError())

    with monkeypatch.context() as patch:
        patch.setattr(payment_effects, "consume_order", interrupt)
        assert deliver(commerce, payload, 503)["error"]["code"] == "DATABASE_UNAVAILABLE"
    assert commerce.value(Product, product, "stock") == 1
    assert commerce.value(Order, order["id"], "status") == "awaiting_payment"
    assert count(commerce, Movement, order_id=order["id"]) == count(commerce, WebhookEvent, id=payload["id"]) == 0
    assert count(commerce, Reservation, order_id=order["id"], status="held") == 1
    assert deliver(commerce, payload)["data"]["outcome"] == "applied"
    assert commerce.value(Product, product, "stock") == 0


def test_pool_exhaustion_then_recovery(commerce):
    quote, key = commerce.quote(), str(uuid4())

    async def exhaust():
        async with AsyncExitStack() as stack:
            pids = set()
            for _ in range(4):
                connection = await stack.enter_async_context(commerce.engine.connect())
                pids.add(await connection.scalar(text("SELECT pg_backend_pid()")))
            assert len(pids) == 4
            async with asyncio.timeout(6):
                response = await submit(commerce, quote, key)
            assert response.status_code == 503 and response.json()["error"]["code"] == "DATABASE_UNAVAILABLE"
        assert commerce.engine.pool.checkedout() == 0

    commerce.run(exhaust())
    assert count(commerce, Order, quote_id=quote["id"]) == 0
    assert commerce.run(submit(commerce, quote, key)).status_code == 201
    assert count(commerce, Order, quote_id=quote["id"]) == 1
