import asyncio
import runpy
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

import httpx
import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import text

from app.core.config import get_settings
from app.main import app
from app.modules.catalog.models.catalog import GoldRate, Product, ProductOption
from app.modules.catalog.schemas.catalog_settings import RateData
from app.modules.pricing.refresh_market import main, stage
from app.modules.pricing.schemas.market import MarketPreview, MarketReview
from app.modules.pricing.services.market_feed import GOLD_URL, fetch, parse, reference_rate
from app.modules.pricing.services.rate_reads import load_rates
from commerce_harness import SHIPPING

PATH = "admin/gold-market"
PUBLISH = PATH + "/approve"


def inputs(now):
    gold = {"price": Decimal("3110.34768"), "symbol": "XAU", "currency": "USD", "updatedAt": now.isoformat()}
    fx = {"result": "success", "base_code": "USD", "rates": {"NGN": 1500}, "time_last_update_unix": int(now.timestamp())}
    return gold, fx


def test_conversion_and_source_clocks():
    now = datetime.now(timezone.utc)
    gold, fx = inputs(now)
    sample = parse(gold, fx, now)
    assert [reference_rate(sample, k) for k in ("1k", "18k", "24k")] == [6250, 112500, 150000]
    assert sample.expires_at == now + timedelta(hours=24)
    for change in ({"price": True}, {"price": Decimal("NaN")}, {"price": -1}, {"symbol": "XAG"},
                   {"currency": "GBP"}, {"updatedAt": (now - timedelta(days=1)).isoformat()},
                   {"updatedAt": (now + timedelta(seconds=1)).isoformat()}):
        with pytest.raises(ValueError):
            parse({**gold, **change}, fx, now)
    for change in ({"base_code": "GBP"}, {"rates": {}}, {"time_last_update_unix": int(now.timestamp()) - 129600}):
        with pytest.raises((KeyError, ValueError)):
            parse(gold, {**fx, **change}, now)


def test_disabled_and_failed_refresh(monkeypatch):
    monkeypatch.setattr(get_settings(), "gold_market_enabled", False)
    with pytest.raises(SystemExit, match="disabled"):
        asyncio.run(main())

    async def scenario():
        def respond(request):
            if str(request.url) == GOLD_URL:
                return httpx.Response(200, json={"price": 123})
            return httpx.Response(429)
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            with pytest.raises(httpx.HTTPStatusError):
                await fetch(client)
    asyncio.run(scenario())


def test_market_examples():
    paths = app.openapi()["paths"]
    for path, method, model in ((PATH, "get", MarketReview), (PATH + "/preview", "post", MarketPreview), (PUBLISH, "post", RateData)):
        operation = paths["/v1/" + path][method]
        assert operation["security"] and operation["x-required-permissions"] == ["gold_rates.update"]
        example = operation["responses"]["200"]["content"]["application/json"]["example"]
        model.model_validate(example["data"])


def test_review_and_approval(commerce, monkeypatch):
    h = commerce
    h.activate(h.admin)
    h.call("GET", PATH, status=403)
    monkeypatch.setattr(h.admin, "role", "super_admin")
    monkeypatch.setattr(get_settings(), "gold_market_enabled", True)
    h.call("GET", PATH, status=409)
    now = datetime.now(timezone.utc)

    async def refresh(when):
        async with h.factory() as session:
            return await stage(session, parse(*inputs(when), now))

    assert h.run(refresh(now - timedelta(minutes=1)))
    def reviewed():
        choice = h.call("GET", PATH)["data"]["choices"][0]
        body = {k: choice[k] for k in ("observation_id", "karat", "expected_revision", "supplier_revision")}
        body.update(basis="market", markup_percent="15")
        result = h.call("POST", PATH + "/preview", body)["data"]
        return {**body, "confirmed_rate": result["selling_rate"], "acknowledge_warnings": True}

    first = reviewed()
    async def simultaneous_refresh():
        return await asyncio.gather(refresh(now), refresh(now))

    assert sorted(h.run(simultaneous_refresh())) == [False, True]
    with pytest.raises(ValueError, match="regressed"):
        h.run(refresh(now - timedelta(minutes=1)))
    assert not h.run(refresh(now))
    assert h.call("GET", "admin/gold-rates")["data"] == []
    h.call("POST", PUBLISH, first, status=409)
    proposal = reviewed()
    h.call("POST", PUBLISH, {**proposal, "confirmed_rate": "1"}, status=409)
    async def simultaneous_approval():
        return await asyncio.gather(h.request("POST", PUBLISH, proposal), h.request("POST", PUBLISH, proposal))

    attempts = h.run(simultaneous_approval())
    assert sorted(response.status_code for response in attempts) == [200, 409]
    saved = next(response.json()["data"] for response in attempts if response.status_code == 200)
    assert saved["expires_at"] and saved["basis"] == "selling"
    assert Decimal(saved["rate"]) == 129375
    h.call("POST", PUBLISH, proposal, status=409)
    h.call("PUT", "admin/gold-rates", {"rates": {"18k": "123"}}, status=409)
    pending = reviewed()

    product = h.product()
    h.edit(Product, product, is_gold_karat_priced=True, gold_weight_grams=Decimal("2"))

    async def add_selection():
        async with h.factory() as session:
            session.add(ProductOption(product_id=product, kind="gold_karats", value="18k", position=0))
            await session.commit()

    h.run(add_selection())
    h.activate()
    h.quote(product, karat="18k")

    async def expire():
        async with h.factory() as session:
            assert "18k" in await load_rates(session)
            row = await session.get(GoldRate, ("18k", "selling"))
            row.expires_at = now - timedelta(seconds=1)
            await session.commit()
            assert "18k" not in await load_rates(session)

    h.run(expire())
    result = h.call("POST", "checkout/quote", {"items": [{"product_id": product, "karat": "18k", "quantity": 1}],
                                              "shipping": SHIPPING}, status=422)
    assert result["error"]["code"] == "PRICE_UNAVAILABLE"
    h.activate(h.admin)
    cost = h.call("PUT", "admin/gold-rates/18k", {"rate": "90000", "basis": "supplier",
        "source_label": "Private", "observed_at": now.isoformat(), "expected_revision": None})["data"]
    assert cost["basis"] == "supplier"
    assert h.call("GET", PATH)["data"]["choices"][0]["expected_revision"] == saved["revision"]
    manual = h.call("PUT", "admin/gold-rates/18k", {"rate": "100000", "basis": "selling",
        "source_label": "Private", "observed_at": now.isoformat(), "expected_revision": saved["revision"]})["data"]
    assert manual["expires_at"] is None
    h.activate()
    h.quote(product, karat="18k")
    h.activate(h.admin)
    h.call("POST", PUBLISH, pending, status=409)
    monkeypatch.setattr(get_settings(), "gold_market_enabled", False)
    h.call("POST", PUBLISH, pending, status=409)


def test_market_migration(commerce_database):
    h = commerce_database
    migration = runpy.run_path(str(Path(__file__).parents[1] / "alembic/versions/0020_gold_market.py"))

    def apply(connection):
        schema = "market_test_" + uuid4().hex
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
        connection.execute(text(f'SET LOCAL search_path TO "{schema}"'))
        connection.execute(text("CREATE TABLE catalog_gold_rates (rate numeric)"))
        connection.execute(text("INSERT INTO catalog_gold_rates VALUES (123)"))
        with Operations.context(MigrationContext.configure(connection)):
            migration["upgrade"]()
            assert connection.scalar(text("SELECT rate FROM catalog_gold_rates WHERE expires_at IS NULL")) == 123
            migration["downgrade"]()
            assert connection.scalar(text("SELECT to_regclass('gold_market_observations')")) is None

    async def scenario():
        async with h.root_engine.connect() as connection:
            await connection.run_sync(apply)
            await connection.rollback()

    h.run(scenario())
