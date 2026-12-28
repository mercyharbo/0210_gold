from app.core.permissions import ALL_PERMISSIONS
from app.modules.identity.services.identity import admin_permissions
from copy import deepcopy
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.modules.reporting.routes import admin_overview
from app.db.session import get_db_session
from app.main import create_app
from app.modules.reporting.schemas.admin_overview import AdminOverview
from app.modules.reporting.services.admin_overview import read_overview
from app.modules.identity.services.identity import current_profile


@pytest.fixture
def api(monkeypatch):
    app = create_app()
    identity = SimpleNamespace(role="admin", id="admin")

    async def profile():
        return identity

    async def database():
        yield SimpleNamespace()

    read = AsyncMock(return_value=AdminOverview.model_validate(admin_overview.EXAMPLE["data"]))
    monkeypatch.setattr(admin_overview, "read_overview", read)
    app.dependency_overrides[current_profile] = profile
    app.dependency_overrides[admin_permissions] = lambda: ALL_PERMISSIONS  # holds every permission
    app.dependency_overrides[get_db_session] = database
    with TestClient(app) as client:
        yield client, identity, read


def test_admin_only_default_and_period_validation(api):
    client, identity, read = api
    response = client.get("/v1/admin/overview")
    assert response.status_code == 200 and response.json()["message"] == admin_overview.MESSAGE
    assert response.headers["cache-control"] == "private, no-store"
    assert read.await_args.args[1] == "30d"
    for period in ["7d", "30d", "90d"]:
        assert client.get(f"/v1/admin/overview?period={period}").status_code == 200
    for period in ["all", "0d", "365d"]:
        assert client.get(f"/v1/admin/overview?period={period}").status_code == 422
    identity.role = "customer"
    assert client.get("/v1/admin/overview").status_code == 403
    identity.role = "super_admin"
    assert client.get("/v1/admin/overview").status_code == 200
    client.app.dependency_overrides.pop(current_profile)
    assert client.get("/v1/admin/overview").status_code == 401


def test_swagger_contract_security_example_and_failures(api):
    client, _, _ = api
    operation = client.app.openapi()["paths"]["/v1/admin/overview"]["get"]
    assert operation["security"] and operation["operationId"] == "getAdminOverview"
    assert {"200", "401", "403", "422", "503"} <= operation["responses"].keys()
    example = operation["responses"]["200"]["content"]["application/json"]["example"]
    assert example["message"] == admin_overview.MESSAGE
    assert len(AdminOverview.model_validate(example["data"]).trend) == 7
    assert client.get("/v1/admin/overview?period=7d").json() == example
    client.app.dependency_overrides[admin_permissions] = lambda: frozenset({"orders.view"})
    assert client.get("/v1/admin/overview").status_code == 403


@pytest.mark.asyncio
@pytest.mark.parametrize("amount,count,average", [
    ("100.01", 2, "50.01"), ("0.00", 0, "0.00"),
    ("19999999999999999.98", 2, "9999999999999999.99"),
])
async def test_service_decimal_average_zero_fill_and_no_writes(amount, count, average):
    def result(value):
        return SimpleNamespace(mappings=lambda: SimpleNamespace(one=lambda: value, all=lambda: value))

    session = SimpleNamespace(execute=AsyncMock(side_effect=[
        result({"amount": Decimal(amount), "count": count, "sales": Decimal(amount), "accepted": count}),
        result([]), result([]), result([{
            "id": "example", "shipping": {"name": "Current name", "recipient_name": "Legacy name"},
            "customer_id": None, "created_at": "2026-12-03T08:30:00Z", "total": 100,
            "acceptance_status": "pending", "status": "paid", "fulfilment_status": "unfulfilled",
        }]),
        result(admin_overview.EXAMPLE["data"]["attention"]), result({}),
    ]), scalar=AsyncMock(side_effect=[3]))
    data = await read_overview(session, "30d")
    assert data.recent_orders[0].recipient_name == "Current name"
    assert data.recent_orders[0].acceptance_status == "pending"
    assert data.metrics.accepted_sales == Decimal(amount) and data.metrics.accepted_orders == count
    assert data.metrics.average_order_value == Decimal(average)
    assert data.metrics.payment_received == Decimal(amount) and data.metrics.orders_placed == 3
    assert len(data.trend) == 30 and all(day.payment_received == 0 for day in data.trend)
    assert data.payment_environment == "sandbox"
    assert session.execute.await_count == 6 and session.scalar.await_count == 1


def test_example_has_no_customer_records():
    example = deepcopy(admin_overview.EXAMPLE)
    assert example["data"]["recent_orders"] == []
    assert example["data"]["metrics"]["average_order_value"] == "0.00"
