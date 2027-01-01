"""Bounded local checkout exercise. Never issue requests to a deployed host."""
import asyncio
import os
from statistics import quantiles
from time import perf_counter

import pytest

from app.modules.catalog.models.catalog import Product
from app.modules.orders.models.commerce import Reservation
from test_commerce_reliability import count, submit

pytestmark = pytest.mark.skipif(os.getenv("RUN_COMMERCE_DB_TESTS") != "local", reason="Disposable PostgreSQL only")


def test_repeated_bursts_preserve_inventory(commerce):
    durations = []

    async def timed(quote):
        start = perf_counter()
        response = await submit(commerce, quote)
        durations.append(perf_counter() - start)
        return response

    async def burst(quotes):
        async with asyncio.timeout(30):
            return await asyncio.gather(*(timed(quote) for quote in quotes))

    for _ in range(5):
        product = commerce.product(stock=5)
        quotes = [commerce.quote(product) for _ in range(10)]
        results = commerce.run(burst(quotes))
        assert sorted(r.status_code for r in results) == [201] * 5 + [409] * 5
        assert all(r.json()["error"]["code"] == "INSUFFICIENT_STOCK" for r in results if r.status_code == 409)
        assert count(commerce, Reservation, product_id=product, status="held") == 5
        assert commerce.value(Product, product, "stock") == 5

    p95 = quantiles(durations, n=100, method="inclusive")[94]
    print(f"Local checkout: {len(durations)} attempts, p95 {p95 * 1000:.0f} ms, max {max(durations) * 1000:.0f} ms")
