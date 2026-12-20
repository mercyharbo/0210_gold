from unittest.mock import AsyncMock

import httpx
from pydantic import TypeAdapter

from app.db.session import get_db_session
from app.main import create_app
from app.modules.fulfilment.docs.procurement import DATA, EXAMPLES
from app.modules.fulfilment.routes import procurement
from app.modules.fulfilment.schemas.procurement import Action, ProcurementData
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.schemas.envelope import ApiFailure, ApiSuccess


async def test_authorization_validation_and_csrf(monkeypatch):
    app = create_app()
    granted = {"orders.view", "orders.manage_delivery"}
    app.dependency_overrides[get_db_session] = lambda: None
    app.dependency_overrides[current_profile] = lambda: Profile(id="staff", role="admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset(granted)
    save = AsyncMock(return_value=ProcurementData.model_validate(DATA))
    monkeypatch.setattr(procurement, "advance", save)
    path = f"/v1/admin/procurement/{DATA['order_id']}"
    headers = {"Idempotency-Key": "supplier-order-001"}
    body = EXAMPLES["ordered"]["value"]
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.get(path)).status_code == 403
        assert (await client.post(path, json=body, headers=headers)).status_code == 403
        granted.add("orders.manage_procurement")
        assert (await client.post(path, json=body)).status_code == 422
        for invalid in (body | {"status": "paid"}, EXAMPLES["supplier_paid"]["value"] | {"amount": "-1"},
                        {"action": "inspected"}, {"action": "inspect", "lines": []}):
            assert (await client.post(path, json=invalid, headers=headers)).status_code == 422
        response = await client.post(path, json=body, headers=headers)
        assert response.json()["message"] == "Supplier progress recorded."
        assert save.await_args.args[-2:] == ("supplier-order-001", "staff")
        app.dependency_overrides.pop(current_profile)
        assert (await client.get(path)).status_code == 401
        client.cookies.set("fmluxe_session", "fixture")
        assert (await client.post(path, json=body, headers=headers)).status_code == 403
        save.assert_awaited_once()


def test_contract_examples():
    paths = create_app().openapi()["paths"]
    methods = paths["/v1/admin/procurement/{identifier}"]
    for operation in methods.values():
        assert operation["x-required-permissions"] == ["orders.manage_procurement"]
        assert operation["security"] == [{"HTTPBearer": []}, {"BackendSession": []}]
        for code, response in operation["responses"].items():
            model = ApiSuccess[ProcurementData] if code == "200" else ApiFailure
            model.model_validate(response["content"]["application/json"]["example"])
    body = methods["post"]["requestBody"]["content"]["application/json"]
    assert body["schema"]["discriminator"]["propertyName"] == "action"
    for example in body["examples"].values():
        TypeAdapter(Action).validate_python(example["value"])
    assert "procurement_status" in {item["name"] for item in paths["/v1/admin/orders"]["get"]["parameters"]}
