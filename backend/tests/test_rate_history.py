from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from runpy import run_path
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
from httpx import ASGITransport, AsyncClient

from app.db.session import get_db_session
from app.main import create_app
from app.modules.catalog.models.catalog import GoldRate
from app.modules.catalog.services import catalog_publication
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.pricing.docs.gold import RATE_BODY
from app.modules.pricing.models.gold import GoldRateVersion
from app.modules.pricing.services import rate_writes
from gold_harness import fixture

PATH = "/v1/admin/gold-rate-history"
RATES = "/v1/admin/gold-rates"


def event(hour, rate, basis="selling", method="manual", **extra):
    return GoldRateVersion(id=str(uuid4()), karat="18k", basis=basis, rate=rate, method=method,
                           action="set" if rate else "removed", source_label="Private quote +15%",
                           recorded_at=datetime(2026, 12, 10, hour, tzinfo=timezone.utc), **extra)


@pytest.fixture
def catalog(monkeypatch):
    engine, db, session, _ = fixture()
    app = create_app()
    profile = Profile(id="alice", role="super_admin", name="Alice")
    app.dependency_overrides[get_db_session] = lambda: session
    app.dependency_overrides[current_profile] = lambda: profile
    app.dependency_overrides[admin_permissions] = lambda: frozenset({"gold_rates.view", "gold_rates.update"})
    for module in (rate_writes, catalog_publication):
        monkeypatch.setattr(module, "advisory", AsyncMock())
    db.add_all([
        event(19, 100, method=None),
        event(20, 110, "supplier", actor_id="private", actor_name="Private operator"),
        event(22, 120, actor_id="alice", actor_name="Alice"),
        event(23, 138, method="supplier_markup", market_reference=112, supplier_cost=110, markup_percent=15,
              actor_id="bob", actor_name="Bob"),
        GoldRate(karat="18k", rate=110, basis="supplier", source_label="Private quote"),
    ])
    db.get(GoldRate, ("18k", "selling")).source_label = "Private quote +15%"
    db.commit()
    client = AsyncClient(transport=ASGITransport(app=app), base_url="http://test",
                         headers={"Authorization": "Bearer fixture"})
    yield db, profile, client
    db.close()
    engine.dispose()


@pytest.mark.asyncio
async def test_owner_comparison_before_pagination_and_filtering(catalog):
    db, _, client = catalog
    async with client:
        page = (await client.get(PATH, params={"karat": "18k", "page_size": 1})).json()["data"]
        assert page["total"] == 4
        assert page["summary"] == {"selling": 3, "supplier": 1, "approvals": 1}
        row = page["items"][0]
        assert row["actor_name"] == "Bob" and Decimal(row["gross_spread"]) == 28
        assert Decimal(row["change_percent"]) == 15 and Decimal(row["previous_rate"]) == 120
        result = await client.get(PATH, params={"date_from": "2026-12-11", "date_to": "2026-12-11",
                                               "actor_id": "bob", "method": "supplier_markup"})
        assert result.json()["data"]["items"] == [row]
        second = (await client.get(PATH + "?page=2&page_size=1")).json()["data"]["items"][0]
        assert Decimal(second["previous_rate"]) == 100
        assert (await client.get(PATH + "?date_to=2026-12-10")).json()["data"]["total"] == 3
        assert (await client.get(PATH + "?date_to=2026-12-10&date_from=2026-12-11")).status_code == 422
        assert (await client.get(PATH + "?basis=supplier")).json()["data"]["total"] == 1
        assert (await client.get(PATH + "?method=unknown")).json()["data"]["total"] == 1
        db.add_all([event(21, None, method=None), event(18, 70, "supplier")])
        db.commit()
        removed = (await client.get(PATH + "?method=removed")).json()["data"]["items"][0]
        assert removed["rate"] is None and removed["change"] is None
        after = (await client.get(PATH + "?actor_id=alice")).json()["data"]["items"][0]
        assert after["previous_rate"] is None and after["change_percent"] is None


@pytest.mark.asyncio
async def test_staff_scope_includes_counts_filters_sources_and_writes(catalog):
    db, profile, client = catalog
    profile.role = "admin"
    async with client:
        rates = await client.get(RATES)
        assert rates.status_code == 200 and "Private" not in rates.text and "supplier" not in rates.text
        response = await client.get(PATH)
        assert "Private" not in response.text and "supplier_markup" not in response.text
        page = response.json()["data"]
        assert page["total"] == 3 and page["summary"]["supplier"] is None
        assert {a["id"] for a in page["actors"]} == {"alice", "bob"}
        row = page["items"][0]
        assert row["method"] == "market" and row["actor_name"] == "Bob"
        assert all(row[k] is None for k in ("source_label", "markup_percent", "supplier_cost", "gross_spread", "market_reference"))
        for query in ("basis=supplier", "method=custom", "method=supplier_markup", "method=market_markup"):
            assert (await client.get(PATH + "?" + query)).status_code == 403
        assert (await client.get(PATH + "?method=market")).json()["data"]["total"] == 1
        assert (await client.put(RATES + "/18k", json={**RATE_BODY, "basis": "supplier"})).status_code == 403
        assert db.get(GoldRate, ("18k", "supplier")).rate == 110
        assert (await client.put(RATES + "/14k", json=RATE_BODY)).status_code == 422
        assert (await client.put(RATES + "/24k", json=RATE_BODY)).status_code == 200
        profile.name = "Changed"
        saved = (await client.get(PATH + "?karat=24k")).json()["data"]["items"][0]
        assert saved["method"] == "manual" and saved["actor_name"] == "Alice"
        profile.role = "customer"
        assert (await client.get(PATH)).status_code == 403


def test_upgrade_preserves_old_history():
    migration = run_path(str(Path(__file__).parents[1] / "alembic/versions/0024_rate_history.py"))
    with sa.create_engine("sqlite://").begin() as connection:
        connection.exec_driver_sql("CREATE TABLE catalog_gold_rate_versions (id text, karat text, basis text, recorded_at text)")
        connection.exec_driver_sql("INSERT INTO catalog_gold_rate_versions VALUES ('old','18k','selling','2026-01-01')")
        with Operations.context(MigrationContext.configure(connection)):
            migration["upgrade"]()
        row = connection.exec_driver_sql("SELECT * FROM catalog_gold_rate_versions").one()
        assert row.id == "old" and row.actor_name is None and row.supplier_cost is None and row.method is None
