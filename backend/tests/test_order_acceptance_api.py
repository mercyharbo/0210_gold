from unittest.mock import AsyncMock
import pytest
from httpx import ASGITransport, AsyncClient
from app.db.session import get_db_session
from app.main import create_app
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import current_profile, admin_permissions
from app.modules.orders.docs.acceptance import BODY, DATA
from app.modules.orders.routes import acceptance
from app.modules.orders.schemas.orders import AdminOrderData
from app.modules.orders.schemas.acceptance import AcceptanceBody
from app.schemas.envelope import ApiFailure, ApiSuccess


@pytest.mark.asyncio
async def test_acceptance_permission_cookie_csrf_and_typed_contract(monkeypatch):
    app = create_app()
    granted = set()

    async def database():
        yield None

    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = lambda: Profile(id="admin", role="admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset(granted)
    decide = AsyncMock(return_value=AdminOrderData.model_validate(DATA))
    monkeypatch.setattr(acceptance, "decide", decide)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        path = f"/v1/admin/orders/{DATA['id']}/acceptance"
        assert (await client.post(path, json=BODY)).status_code == 403
        granted.add("orders.view")
        assert (await client.post(path, json=BODY)).status_code == 403
        granted.add("orders.manage_delivery")
        result = await client.post(path, json=BODY)
        assert result.status_code == 200
        assert result.json()["message"] == "Order acceptance decision recorded."
        assert decide.await_args.args[-1] == "admin"
        assert (await client.post(path, json={**BODY, "decision": "paid"})).status_code == 422
        assert (await client.post(path, json={**BODY, "note": " "})).status_code == 422
        assert (await client.post(path.replace(DATA["id"], "invalid"), json=BODY)).status_code == 422
        app.dependency_overrides.pop(current_profile)
        assert (await client.post(path, json=BODY)).status_code == 401
        client.cookies.set("fmluxe_session", "fixture")
        assert (await client.post(path, json=BODY)).status_code == 403
        assert decide.await_count == 1


def test_acceptance_openapi_examples_and_permissions_match_runtime():
    schema = create_app().openapi()
    operation = schema["paths"]["/v1/admin/orders/{identifier}/acceptance"]["post"]
    assert operation["x-required-permissions"] == ["orders.manage_delivery"]
    assert operation["security"] == [{"HTTPBearer": []}, {"BackendSession": []}]
    success = operation["responses"]["200"]["content"]["application/json"]["example"]
    assert ApiSuccess[AdminOrderData].model_validate(success).message == "Order acceptance decision recorded."
    assert success["data"]["acceptance_status"] == "accepted"
    AcceptanceBody.model_validate(operation["requestBody"]["content"]["application/json"]["schema"]["examples"][0])
    for status in (401, 403, 404, 422, 500, 503):
        ApiFailure.model_validate(operation["responses"][str(status)]["content"]["application/json"]["example"])
    for example in operation["responses"]["409"]["content"]["application/json"]["examples"].values():
        ApiFailure.model_validate(example["value"])
    query = schema["paths"]["/v1/admin/orders"]["get"]["parameters"]
    assert "acceptance_status" in {parameter["name"] for parameter in query}
    for path in ("/v1/admin/orders/{identifier}/fulfilment-transitions", "/v1/admin/orders/bulk-fulfilment-transitions"):
        conflicts = schema["paths"][path]["post"]["responses"]["409"]["content"]["application/json"]["examples"]
        assert ApiFailure.model_validate(conflicts["ORDER_NOT_ACCEPTED"]["value"]).error.code == "ORDER_NOT_ACCEPTED"
