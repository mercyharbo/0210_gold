from app.core.permissions import ALL_PERMISSIONS
from app.modules.orders.models.commerce import Order
from test_overview_queries import database, order
from app.modules.identity.services.identity import admin_permissions
from copy import deepcopy
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from app.modules.orders.routes import admin_orders
from app.modules.checkout.docs.commerce_examples import ORDER
from app.db.session import get_db_session
from app.main import create_app
from app.modules.orders.schemas.orders import AdminOrderPage
from app.modules.identity.services.identity import current_profile


@pytest.fixture
def api(monkeypatch):
    app = create_app()
    session = SimpleNamespace(scalar=AsyncMock(return_value=1), scalars=AsyncMock(
        return_value=SimpleNamespace(all=lambda: [ORDER["id"]])))
    profile = SimpleNamespace(id="admin", role="admin")

    async def database():
        yield session

    async def identity():
        return profile

    result = {**deepcopy(ORDER), "customer_id": "account", "customer_email": "fixture@example.test", "audit": []}
    read = AsyncMock(return_value=result)
    monkeypatch.setattr(admin_orders, "read_order", read)
    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = identity
    app.dependency_overrides[admin_permissions] = lambda: ALL_PERMISSIONS  # holds every permission
    with TestClient(app) as client:
        yield client, session, profile, read


def test_list_message_pagination_filters_and_existing_detail_read_are_preserved(api):
    client, session, _, read = api
    response = client.get("/v1/admin/orders", params={
        "q": "Ada", "checkout_type": "signed_in", "fulfilment_status": "unfulfilled", "status": "paid",
        "date_from": "2026-12-01", "date_to": "2026-12-04", "sort": "total_desc", "page": 2,
    })
    assert response.status_code == 200
    result = response.json()
    assert result["message"] == "Orders loaded." and result["data"]["page"] == 2
    assert result["data"]["items"][0]["total"] == ORDER["total"]
    read.assert_awaited_once_with(session, ORDER["id"], admin=True)
    listing = session.scalars.await_args.args[0]
    counting = session.scalar.await_args.args[0]
    assert str(listing).count("WHERE") == str(counting).count("WHERE")
    assert listing._limit_clause.value == 24 and listing._offset_clause.value == 24
    assert "commerce_orders.total DESC" in str(listing)


def test_empty_results_invalid_inputs_auth_and_safe_field_errors(api):
    client, session, profile, read = api
    session.scalar.return_value = 0
    session.scalars.return_value = SimpleNamespace(all=lambda: [])
    assert client.get("/v1/admin/orders").json()["data"]["items"] == []
    read.assert_not_awaited()
    for params in [dict(sort="unknown"), dict(page=0), dict(page_size=101), dict(q="x" * 201),
                   dict(acceptance_status="bad"), dict(procurement_status="bad"), dict(refund_status="bad"),
                   dict(checkout_type="email"), dict(fulfilment_status="cancelled"), dict(date_from="not-a-date")]:
        assert client.get("/v1/admin/orders", params=params).status_code == 422
    response = client.get("/v1/admin/orders?date_from=2026-12-04&date_to=2026-12-01")
    assert response.status_code == 422 and "query.date_to" in response.json()["error"]["fieldErrors"]
    profile.role = "customer"
    assert client.get("/v1/admin/orders").status_code == 403
    profile.role = "super_admin"
    assert client.get("/v1/admin/orders").status_code == 200
    client.app.dependency_overrides.pop(current_profile)
    assert client.get("/v1/admin/orders").status_code == 401


def test_openapi_documents_filters_and_validates_success_example(api):
    client, _, _, _ = api
    operation = client.app.openapi()["paths"]["/v1/admin/orders"]["get"]
    assert operation["security"]
    parameters = {item["name"] for item in operation["parameters"]}
    assert {"q", "status", "fulfilment_status", "checkout_type", "date_from", "date_to", "sort", "customer_id", "page", "page_size"} <= parameters
    assert {"acceptance_status", "procurement_status", "refund_status"} <= parameters
    example = operation["responses"]["200"]["content"]["application/json"]["example"]
    assert example["message"] == "Orders loaded."
    TypeAdapter(AdminOrderPage).validate_python(example["data"])


def test_workflow_filters_count_and_page_only_matching_orders(api, database):
    client, session, _, _ = api
    for name, decision, stage, refund in [
        ("first", "accepted", "on_hold", None), ("second", "accepted", "on_hold", None),
        ("third", "accepted", "packaged", None), ("fourth", "declined", None, "manual"),
        ("fifth", "declined", None, "confirmed"), ("sixth", "pending", None, None),
    ]:
        order(database, name)
        database.execute(Order.__table__.update().where(Order.id == name).values(
            acceptance_status=decision, procurement_status=stage, refund_status=refund))

    def matching(**filters):
        params = dict(status="paid", fulfilment_status="unfulfilled", page_size=1, **filters)
        assert client.get("/v1/admin/orders", params=params).status_code == 200
        total = database.scalar(session.scalar.await_args.args[0])
        ids = list(database.scalars(session.scalars.await_args.args[0]))
        return total, ids

    assert matching(acceptance_status="accepted", procurement_status="on_hold", page=2) == (2, ["second"])
    assert matching(acceptance_status="pending") == (1, ["sixth"])
    assert matching(acceptance_status="declined", refund_status="manual") == (1, ["fourth"])
    assert matching(procurement_status="on_hold", refund_status="manual") == (0, [])
