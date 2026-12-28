from datetime import datetime, timezone
import httpx
import pytest

from app.db.session import get_db_session
from app.main import create_app
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.inventory.models.ledger import Movement
from gold_harness import FIRST, PRODUCT, SECOND, fixture

ROOT = "/v1/admin/inventory"


@pytest.fixture
def history_app():
    engine, db, session, product = fixture()
    product.sku = "0210-BR-0001"
    for day, hour, before, after in [(1, 22, 0, 6), (1, 23, 6, 8), (2, 22, 8, 5), (2, 23, 5, 7)]:
        db.add(Movement(product_id=PRODUCT, gold_option_id=FIRST, stock_before=before, stock_after=after,
                        kind="correction" if after < before else "receipt", reason="Checked", actor_id="staff",
                        created_at=datetime(2026, 12, day, hour, tzinfo=timezone.utc)))
    db.add(Movement(product_id=SECOND, kind="catalog", stock_before=0, stock_after=1, reason="Opening"))
    db.commit()
    app = create_app()
    grants = {"inventory.view"}
    app.dependency_overrides[get_db_session] = lambda: session
    app.dependency_overrides[current_profile] = lambda: Profile(id="staff", role="admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset(grants)
    yield app, grants
    db.close()
    engine.dispose()


async def test_movement_search_paging_and_lagos_cutoffs(history_app):
    app, _ = history_app
    params = dict(date_from="2026-12-02", date_to="2026-12-02", q="br-0001", page_size=1)
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        path = ROOT + "/movements"
        response = await client.get(path, params=params)
        assert response.status_code == 200 and "no-store" in response.headers["cache-control"]
        assert response.json()["message"] == "Inventory history loaded."
        data = response.json()["data"]
        assert (data["total"], data["pieces_in"], data["pieces_out"]) == (2, 2, 3)
        first, = data["items"]
        assert first["product_name"] == "Bracelet" and first["karat"] == "18k"
        assert first["kind"] == "correction" and first["created_at"].endswith("Z")
        past = (await client.get(path, params=params | {"page": 3})).json()["data"]
        assert past["items"] == [] and past["pieces_out"] == 3
        subset = (await client.get(path, params=params | {"kind": "receipt"})).json()["data"]
        assert subset["total"] == 1 and subset["pieces_out"] == 0
        missing = (await client.get(path, params={"product_id": SECOND})).json()["data"]
        assert missing["items"][0]["product_name"] is None
        assert (await client.get(path, params={"q": "%"})).json()["data"]["total"] == 0
        for invalid in ({"kind": "unknown"}, {"date_to": "2026-12-01"}, {"page": 0}):
            assert (await client.get(path, params=params | invalid)).status_code == 422


async def test_report_access_is_independent(history_app):
    app, grants = history_app
    params = dict(date_from="2026-12-01", date_to="2026-12-31")
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.get(ROOT + "/channels", params=params)).status_code == 403
        grants.clear()
        grants.add("inventory.reports")
        assert (await client.get(ROOT + "/movements")).status_code == 403
        result = await client.get(ROOT + "/channels", params=params)
        assert result.status_code == 200 and "no-store" in result.headers["cache-control"]
        assert result.json()["message"] == "Channel collections loaded."
        assert len(result.json()["data"]) == 4
