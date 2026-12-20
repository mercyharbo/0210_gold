from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.modules.customers.docs.account_docs import ACCOUNT_MESSAGES
from app.modules.checkout.docs.commerce_examples import ORDER
from app.modules.customers.routes import account_operations
from app.core.errors import AppError
from app.db.session import get_db_session
from app.main import create_app
from app.modules.customers.schemas.account import Page
from app.modules.orders.schemas.orders import OrderData
from app.modules.orders.services.commerce_common import owned_order
from app.modules.identity.services.identity import current_profile


@pytest.fixture
def api(monkeypatch):
    app = create_app()
    session = SimpleNamespace(scalar=AsyncMock(return_value=25), scalars=AsyncMock(
        return_value=SimpleNamespace(all=lambda: [SimpleNamespace(id=ORDER["id"])])))

    async def database():
        yield session

    async def customer():
        return SimpleNamespace(id="owner")

    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = customer
    read = AsyncMock(return_value=ORDER)
    monkeypatch.setattr(account_operations, "read_order", read)
    with TestClient(app) as client:
        yield client, session, read


def test_history_is_owner_scoped_paginated_and_uses_saved_details(api):
    client, session, read = api
    response = client.get("/v1/orders?page=2&page_size=24&status=expired")
    assert response.status_code == 200
    result = response.json()
    assert result["message"] == ACCOUNT_MESSAGES["listOwnedOrderHistory"]
    assert result["data"]["total"] == 25 and result["data"]["page"] == 2
    assert result["data"]["items"][0]["total"] == ORDER["total"]
    read.assert_awaited_once_with(session, ORDER["id"], "owner")
    query = session.scalars.await_args.args[0]
    sql, params = str(query), query.compile().params
    assert "orders.customer_id" in sql and "owner" in params.values()
    assert "CASE WHEN" in sql and "expired" in params.values()
    assert "ORDER BY commerce_orders.created_at DESC, commerce_orders.id" in sql
    assert "LIMIT" in sql and "OFFSET" in sql
    assert query._limit_clause.value == 24 and query._offset_clause.value == 24


def test_empty_history_and_query_validation(api):
    client, session, read = api
    session.scalar.return_value = 0
    session.scalars.return_value = SimpleNamespace(all=lambda: [])
    assert client.get("/v1/orders").json()["data"] == {"items": [], "total": 0, "page": 1, "page_size": 24}
    read.assert_not_awaited()
    for query in ["page=0", "page_size=101", "status=not-a-status"]:
        assert client.get("/v1/orders?" + query).status_code == 422


def test_history_requires_auth_and_documents_the_actual_contract(api):
    client, _, _ = api
    schema = client.app.openapi()
    operation = schema["paths"]["/v1/orders"]["get"]
    assert operation["security"]
    example = operation["responses"]["200"]["content"]["application/json"]["example"]
    TypeAdapter(Page[OrderData]).validate_python(example["data"])
    assert example["message"] == ACCOUNT_MESSAGES["listOwnedOrderHistory"]
    client.app.dependency_overrides.pop(current_profile)
    assert client.get("/v1/orders").status_code == 401


@pytest.mark.asyncio
async def test_order_details_do_not_grant_access_to_a_different_owner():
    session = SimpleNamespace(scalar=AsyncMock(return_value=None))
    with pytest.raises(AppError) as failure:
        await owned_order(session, ORDER["id"], "other-owner")
    assert failure.value.status_code == 404
    params = session.scalar.await_args.args[0].compile().params
    assert "other-owner" in params.values() and ORDER["id"] in params.values()
