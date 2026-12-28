from datetime import datetime, timezone
from decimal import Decimal

import httpx
import pytest

from app.db.session import get_db_session
from app.main import create_app
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.inventory.models.ledger import ExternalSale, ExternalSaleLine
from app.modules.inventory.schemas.sale_history import SaleFilters, SaleHistory
from app.modules.inventory.services.sale_history import sale_history
from app.modules.orders.models.commerce import new_id
from gold_harness import PRODUCT, fixture


@pytest.fixture
def sales():
    engine, db, session, _ = fixture()
    first = dict(name="Gold chain", sku="NC-100", availability_mode="owned_stock", unit_price="50.01")
    second = dict(first, name="Gold ring", sku="RG-200", variant_sku="Ring_10%")
    for i, (status, collected, created) in enumerate([
        ("deposit", "40.01", "2026-12-19T23:00:00"),
        ("completed", "100.02", "2026-12-20T22:59:59"),
        ("returned", "100.02", "2026-12-20T23:00:00"),
        ("cancelled", "60.00", "2026-12-19T22:59:59"),
    ]):
        sale = ExternalSale(
            id=new_id(), reference=f"EXT-{i}", product_id=PRODUCT, status=status,
            channel="offline" if i else "instagram", customer={"name": "Private contact"},
            total=Decimal("100.02"), collected=Decimal(collected),
            created_at=datetime.fromisoformat(created).replace(tzinfo=timezone.utc),
            quantity=1 if not i else 2, snapshot=first,
        )
        if not i:
            sale.lines = [ExternalSaleLine(position=index, product_id=PRODUCT, quantity=1, snapshot=snapshot)
                          for index, snapshot in enumerate([first, second])]
        db.add(sale)
    db.commit()
    db.expire_all()
    try:
        yield session
    finally:
        db.close()
        engine.dispose()


async def test_full_filtered_summary_even_past_last_page(sales):
    for page, refs in [(1, ["EXT-2", "EXT-1"]), (2, ["EXT-0", "EXT-3"]), (3, [])]:
        data = SaleHistory(**await sale_history(sales, SaleFilters(page=page, page_size=2, q="  gold  ")))
        assert [item.reference for item in data.items] == refs
        assert data.total == 4
        assert data.summary.total == Decimal("200.04")
        assert data.summary.collected == Decimal("140.03")
        assert data.summary.balance_due == Decimal("60.01")
        assert data.summary.open_deposits == 1


async def test_search_and_creation_days(sales):
    async def matches(**params):
        result = await sale_history(sales, SaleFilters(**params))
        return [sale.reference for sale in result["items"]]

    assert await matches(date_from="2026-12-20", date_to="2026-12-20") == ["EXT-1", "EXT-0"]
    assert await matches(q="riNG_10%") == ["EXT-0"]
    assert await matches(q="%") == ["EXT-0"]
    assert await matches(q="RG-2", outstanding_only=True, channel="instagram") == ["EXT-0"]
    assert await matches(q="NC-1", reference="ext-3") == ["EXT-3"]
    assert await matches(q="xt-1", channel="offline") == ["EXT-1"]
    assert await matches(q="Private contact") == []
    assert await matches(outstanding_only=True, status="cancelled") == []
    for status in ("cancelled", "returned"):
        page = SaleHistory(**await sale_history(sales, SaleFilters(status=status)))
        assert page.total == 1 and page.items[0].collected > 0
        assert not any(page.summary.model_dump().values())


async def test_sales_http_contract_and_privacy(sales):
    app = create_app()
    roles = {"inventory.view"}
    app.dependency_overrides[get_db_session] = lambda: sales
    app.dependency_overrides[current_profile] = lambda: Profile(id="staff", role="admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset(roles)
    path = "/v1/admin/inventory/sales"
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get(path, params={"q": "ring", "outstanding_only": "true"})
        assert response.status_code == 200 and response.json()["message"] == "External sales loaded."
        assert "no-store" in response.headers["cache-control"] and "Private contact" not in response.text
        data = response.json()["data"]
        assert len(data["items"][0]["lines"]) == 2
        assert data["summary"] == dict(total="100.02", collected="40.01", balance_due="60.01", open_deposits=1)
        roles.add("inventory.record_sales")
        assert "Private contact" in (await client.get(path)).text
        error = await client.get(path, params={"date_from": "2026-12-20", "date_to": "2026-12-19"})
        assert error.status_code == 422
        assert error.json()["error"]["code"] == "INVALID_DATE_RANGE"
        assert "query.date_to" in error.json()["error"]["fieldErrors"]
        for params in [{"q": "a" * 101}, {"page": 0}, {"status": "paid"}, {"page_size": 101}]:
            assert (await client.get(path, params=params)).status_code == 422
        roles.remove("inventory.view")
        assert (await client.get(path)).status_code == 403
