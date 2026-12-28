from unittest.mock import AsyncMock

import httpx
from sqlalchemy.exc import SQLAlchemyError

from app.db.session import get_db_session
from app.main import create_app
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.inventory.docs import stock as docs
from app.modules.inventory.routes import stock
from app.modules.inventory.schemas.stock import InventoryFilters, InventoryPage
from app.schemas.envelope import ApiFailure, ApiSuccess

PATH = "/v1/admin/inventory/stock"


async def test_stock_read_requires_inventory_view_and_valid_filters(monkeypatch):
    app = create_app()
    app.dependency_overrides[get_db_session] = lambda: None
    granted = {"inventory.adjust", "products.view"}
    read = AsyncMock(return_value=InventoryPage.model_validate(docs.EXAMPLE))
    monkeypatch.setattr(stock, "inventory_stock", read)
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        anonymous = await client.get(PATH)
        assert anonymous.status_code == 401
        assert anonymous.json() == example(401)
        app.dependency_overrides[current_profile] = lambda: Profile(id="staff", role="admin")
        app.dependency_overrides[admin_permissions] = lambda: frozenset(granted)
        forbidden = await client.get(PATH)
        assert forbidden.status_code == 403
        assert forbidden.json() == example(403)
        granted.clear()
        granted.add("inventory.view")
        invalid = await client.get(PATH, params={"page": 0})
        assert invalid.status_code == 422
        assert invalid.json() == example(422)
        for params in ({"page_size": 101}, {"q": "x" * 101}, {"category": ""},
                       {"availability_mode": "both"}, {"availability": "pending"}, {"q": "\x00"}, {"category": "\x00"}):
            assert (await client.get(PATH, params=params)).status_code == 422
        read.assert_not_awaited()
        filters = dict(q="bracelet", category="bracelets")
        result = await client.get(PATH, params=filters)
        read.assert_awaited_once_with(None, InventoryFilters(**filters))
        assert result.status_code == 200
        assert "no-store" in result.headers["cache-control"]
        assert result.json() == example(200)
        read.side_effect = SQLAlchemyError("sensitive internal details")
        failure = await client.get(PATH)
        assert failure.status_code == 503
        assert failure.json() == example(503)


def example(status):
    return docs.RESPONSES[status]["content"]["application/json"]["example"]


def test_stock_openapi_documents_read_only_access_and_examples():
    path = create_app().openapi()["paths"][PATH]
    assert set(path) == {"get"}
    operation = path["get"]
    assert operation["operationId"] == "listInventoryStock"
    assert operation["security"] == [{"HTTPBearer": []}, {"BackendSession": []}]
    assert operation["x-required-permissions"] == ["inventory.view"]
    assert {p["name"] for p in operation["parameters"]} == set(InventoryFilters.model_fields)
    for code, response in operation["responses"].items():
        model = ApiSuccess[InventoryPage] if code == "200" else ApiFailure
        payload = response["content"]["application/json"]["example"]
        assert model.model_validate(payload).status == int(code)
