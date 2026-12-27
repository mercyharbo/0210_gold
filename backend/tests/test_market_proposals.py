from datetime import datetime, timedelta, timezone
from decimal import Decimal
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.session import get_db_session
from app.main import create_app
from app.modules.catalog.models.catalog import GoldRate
from app.modules.catalog.services import catalog_publication
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.pricing.docs.market import CHOICE, CONFIRM, PREVIEW, PROPOSAL, SELECTION
from app.modules.pricing.models.gold import GoldRateVersion
from app.modules.pricing.models.market import MarketObservation
from app.modules.pricing.schemas.market import Approval, MarketChoice, MarketProposal
from app.modules.pricing.services import market, rate_writes
from app.modules.pricing.services.rate_reads import load_rates
from gold_harness import fixture


def test_preview_examples_and_safety():
    row = MarketChoice.model_validate(CHOICE)
    result = market.calculate(row, MarketProposal.model_validate(PROPOSAL))
    assert result.model_dump(mode="json", exclude_none=True) == PREVIEW
    custom = MarketProposal(**SELECTION, basis="custom", custom_rate="112500")
    result = market.calculate(row, custom)
    assert result.selling_rate == 112500 and result.gross_spread == -7500
    assert len(result.warnings) == 3
    row.supplier_rate = None
    with pytest.raises(AppError) as error:
        market.calculate(row, MarketProposal.model_validate(PROPOSAL))
    assert error.value.code == "INVALID_MARKET_PROPOSAL"
    row.rate = Decimal("100.10")
    result = market.calculate(row, MarketProposal(**SELECTION, basis="market", markup_percent="15"))
    assert result.selling_rate == Decimal("115.12") and result.gross_spread is None


@pytest.mark.parametrize("bad", [{"custom_rate": "123"}, {"markup_percent": 0}, {"markup_percent": "100.01"},
                                 {"basis": "custom"}, {"basis": "selling"}, {"markup_percent": "1.234"}])
def test_no_implicit_or_double_markup(bad):
    with pytest.raises(ValidationError):
        MarketProposal.model_validate({**PROPOSAL, **bad})
    with pytest.raises(ValidationError):
        Approval.model_validate({**SELECTION, "rate": "112500"})


@pytest.mark.asyncio
async def test_approval_with_isolated_catalog(monkeypatch):
    engine, db, session, _ = fixture()
    for module in (market, rate_writes, catalog_publication):
        monkeypatch.setattr(module, "advisory", AsyncMock())
    now = datetime.now(timezone.utc)
    sample = MarketObservation(id=str(uuid4()), gold_at=now, fx_at=now, expires_at=now + timedelta(minutes=1),
                               usd_per_ounce=Decimal("3110.34768"), ngn_per_usd=Decimal(1500))
    monkeypatch.setattr(market, "latest", AsyncMock(return_value=sample))
    monkeypatch.setattr(get_settings(), "gold_market_enabled", True)
    monkeypatch.setattr(get_settings(), "gold_market_markup_percent", Decimal(15))
    try:
        review = await market.review(session)
        row = review.choices[0]
        assert row.rate == 112500 and row.suggested_rate is None
        cost = GoldRate(karat="18k", basis="supplier", rate=Decimal("120000"), revision=str(uuid4()))
        db.add(cost)
        db.commit()
        row = (await market.review(session)).choices[0]
        assert row.suggested_rate == 138000
        proposal = {**PROPOSAL, "observation_id": sample.id, "expected_revision": row.expected_revision,
                    "supplier_revision": cost.revision}
        preview = await market.preview(session, MarketProposal(**proposal))
        assert (await load_rates(session))["18k"] == 140000
        with pytest.raises(AppError) as error:
            await market.approve(session, Approval(**proposal, confirmed_rate=1), None)
        assert error.value.code == "GOLD_RATE_CHANGED"
        with pytest.raises(AppError) as error:
            await market.approve(session, Approval(**{**proposal, "supplier_revision": uuid4()}, confirmed_rate=138000), None)
        assert error.value.code == "GOLD_RATE_CHANGED"
        with pytest.raises(AppError) as error:
            await market.approve(session, Approval(**{**proposal, "basis": "custom", "markup_percent": None,
                                                       "custom_rate": "112500"}, confirmed_rate=112500), None)
        assert error.value.code == "INVALID_MARKET_PROPOSAL"
        body = Approval(**proposal, confirmed_rate=preview.selling_rate)
        saved = await market.approve(session, body, None, actor_name="Owner")
        snapshot = db.get(GoldRateVersion, saved.revision)
        assert snapshot.method == "supplier_markup" and snapshot.actor_name == "Owner"
        assert snapshot.market_reference == 112500 and snapshot.supplier_cost == 120000
        assert snapshot.markup_percent == 15 and snapshot.expires_at == saved.expires_at
        expiry = saved.expires_at.replace(tzinfo=timezone.utc)
        assert now + timedelta(hours=48) <= expiry <= datetime.now(timezone.utc) + timedelta(hours=48)
        assert saved.rate == 138000 and cost.rate == 120000
        with pytest.raises(AppError) as error:
            await market.approve(session, body, None)
        assert error.value.code == "GOLD_RATE_CHANGED"
        sample.expires_at = now
        with pytest.raises(AppError) as error:
            await market.approve(session, body, None)
        assert error.value.code == "MARKET_EXPIRED"
        assert (await load_rates(session))["18k"] == 138000
    finally:
        db.close()
        engine.dispose()


@pytest.mark.asyncio
async def test_owner_only_and_disabled(monkeypatch):
    app = create_app()
    actor = Profile(id="fixture", role="admin")
    app.dependency_overrides[get_db_session] = lambda: None
    app.dependency_overrides[current_profile] = lambda: actor
    app.dependency_overrides[admin_permissions] = lambda: frozenset({"gold_rates.update"})
    monkeypatch.setattr(get_settings(), "gold_market_enabled", False)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test",
                           headers={"Authorization": "Bearer fixture"}) as client:
        path = "/v1/admin/gold-market"
        for suffix, data in (("", None), ("/preview", PROPOSAL), ("/approve", CONFIRM)):
            actor.role = "admin"
            assert (await client.request("POST" if data else "GET", path + suffix, json=data)).status_code == 403
            actor.role = "super_admin"
            response = await client.request("POST" if data else "GET", path + suffix, json=data)
            assert response.status_code == 409 and response.json()["error"]["code"] == "MARKET_DISABLED"


@pytest.mark.asyncio
async def test_owner_http_review_preview_and_approval(monkeypatch):
    engine, db, session, _ = fixture()
    for module in (market, rate_writes, catalog_publication):
        monkeypatch.setattr(module, "advisory", AsyncMock())
    now = datetime.now(timezone.utc)
    sample = MarketObservation(id=str(uuid4()), gold_at=now, fx_at=now, expires_at=now + timedelta(hours=1),
                               usd_per_ounce=Decimal("3110.34768"), ngn_per_usd=Decimal(1500))
    monkeypatch.setattr(market, "latest", AsyncMock(return_value=sample))
    monkeypatch.setattr(get_settings(), "gold_market_enabled", True)
    app = create_app()
    app.dependency_overrides[get_db_session] = lambda: session
    app.dependency_overrides[current_profile] = lambda: Profile(id=str(uuid4()), role="super_admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset({"gold_rates.update"})
    path = "/v1/admin/gold-market"
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test",
                               headers={"Authorization": "Bearer fixture"}) as client:
            response = await client.get(path)
            assert response.status_code == 200
            row = response.json()["data"]["choices"][0]
            assert row["supplier_rate"] is None and row["suggested_rate"] is None
            proposal = {key: row[key] for key in SELECTION}
            proposal.update(basis="market", markup_percent="15")
            result = await client.post(path + "/preview", json=proposal)
            assert result.status_code == 200
            preview = result.json()["data"]
            assert preview["selling_rate"] == "129375.00" and preview["warnings"]
            assert (await load_rates(session))["18k"] == 140000
            approval = {**preview["proposal"], "confirmed_rate": preview["selling_rate"]}
            assert (await client.post(path + "/approve", json=approval)).status_code == 422
            approval["acknowledge_warnings"] = True
            accepted = await client.post(path + "/approve", json=approval)
            assert accepted.status_code == 200
            assert accepted.json()["data"]["basis"] == "selling"
            assert (await load_rates(session))["18k"] == 129375
            assert (await client.post(path + "/approve", json=approval)).status_code == 409
    finally:
        db.close()
        engine.dispose()
