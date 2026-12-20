from types import SimpleNamespace
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter
from unittest.mock import AsyncMock

from app.modules.customers.docs.address_docs import ADDRESS_MESSAGES
from app.core.errors import AppError
from app.db.session import get_db_session
from app.main import create_app
from app.modules.customers.schemas.account import AddressCreate, AddressData, AddressPatch
from app.modules.customers.services import addresses
from app.modules.identity.services.identity import current_profile

ID = "00000000-0000-4000-8000-000000000001"
BODY = {"recipient_name": "Ada James", "phone": "08012345678", "address_line_1": "12 Example Road",
        "state": "Lagos", "local_area": "Ikeja"}
DATA = {**BODY, "country": "Nigeria", "id": ID, "is_default": True, "created_at": "2026-12-02T00:00:00Z"}


@pytest.fixture
def api(monkeypatch):
    app = create_app()
    session = SimpleNamespace()

    async def database():
        yield session

    async def customer():
        return SimpleNamespace(id="owner")

    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = customer
    services = {}
    for name, result in {"listing": [DATA], "create": DATA, "patch": DATA,
                         "remove": {"deleted": True}, "set_default": DATA}.items():
        services[name] = AsyncMock(return_value=result)
        monkeypatch.setattr(addresses, name, services[name])
    with TestClient(app) as client:
        yield client, services


@pytest.mark.parametrize("method,path,body,status,operation,service", [
    ("GET", "", None, 200, "listOwnedAddresses", "listing"),
    ("POST", "", BODY, 201, "createOwnedAddress", "create"),
    ("PATCH", f"/{ID}", {"label": "Work"}, 200, "patchOwnedAddress", "patch"),
    ("DELETE", f"/{ID}", None, 200, "deleteOwnedAddress", "remove"),
    ("PUT", f"/{ID}/default", None, 200, "setDefaultAddress", "set_default"),
])
def test_routes_return_documented_messages_and_pass_customer_identity(api, method, path, body, status, operation, service):
    client, services = api
    response = client.request(method, "/v1/account/addresses" + path, json=body) if body is not None else client.request(method, "/v1/account/addresses" + path)
    assert response.status_code == status
    result = response.json()
    assert result["message"] == ADDRESS_MESSAGES[operation]
    assert result["success"] is True and result["status"] == status
    assert services[service].await_args.args[1] == "owner"


def test_anonymous_address_access_is_denied_without_a_real_database(api):
    client, _ = api
    client.app.dependency_overrides.pop(current_profile)
    response = client.get("/v1/account/addresses")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"


def test_unverified_identity_and_owned_resource_failures_are_preserved(api):
    client, services = api
    services["patch"].side_effect = AppError(code="ADDRESS_NOT_FOUND", message="Address was not found.", status_code=404)
    response = client.patch(f"/v1/account/addresses/{ID}", json={"label": "Home"})
    assert response.status_code == 404
    assert response.json()["error"]["message"] == "Address was not found."

    async def unverified():
        raise AppError(code="EMAIL_NOT_VERIFIED", message="Verify your email before continuing.", status_code=403)

    client.app.dependency_overrides[current_profile] = unverified
    assert client.get("/v1/account/addresses").status_code == 403


def test_post_validation_is_inline_and_patch_rejects_country_and_default(api):
    client, services = api
    response = client.post("/v1/account/addresses", json={**BODY, "local_area": "Unknown"})
    assert response.status_code == 422
    assert "local_area" in response.json()["error"]["fieldErrors"]
    assert services["create"].await_count == 0
    for body in ({"country": "Nigeria"}, {"is_default": True}):
        assert client.patch(f"/v1/account/addresses/{ID}", json=body).status_code == 422


@pytest.mark.asyncio
async def test_patch_validates_the_merged_state_lga_and_rejects_clearing_required_fields(monkeypatch):
    monkeypatch.setattr(addresses, "lock_customer", AsyncMock())
    original = AddressCreate(**BODY)
    row = SimpleNamespace(id=ID, **original.model_dump())
    monkeypatch.setattr(addresses, "owned", AsyncMock(return_value=row))
    session = SimpleNamespace(commit=AsyncMock())
    for changes, field in [({"state": "Ogun"}, "local_area"), ({"state": None}, "state")]:
        with pytest.raises(AppError) as error:
            await addresses.patch(session, "owner", UUID(ID), AddressPatch(**changes))
        assert error.value.code == "INVALID_ADDRESS"
        assert field in error.value.field_errors
    assert session.commit.await_count == 0
    assert row.state == "Lagos"


def test_address_swagger_examples_validate_and_include_security_and_limits(api):
    client, _ = api
    schema = client.app.openapi()
    for path, methods in schema["paths"].items():
        if not path.startswith("/v1/account/addresses"):
            continue
        for operation in methods.values():
            assert operation["security"]
            for status in ("401", "403", "404", "409", "422", "500", "503"):
                assert status in operation["responses"]
            status = "201" if operation["operationId"] == "createOwnedAddress" else "200"
            example = operation["responses"][status]["content"]["application/json"]["example"]
            assert example["message"] == ADDRESS_MESSAGES[operation["operationId"]]
            if operation["operationId"] == "listOwnedAddresses":
                TypeAdapter(list[AddressData]).validate_python(example["data"])
            elif operation["operationId"] != "deleteOwnedAddress":
                AddressData.model_validate(example["data"])
            if operation["operationId"] != "listOwnedAddresses":
                assert {"Origin", "X-CSRF-Token"} <= {item["name"] for item in operation["parameters"]}
    assert schema["components"]["schemas"]["AddressCreate"]["properties"]["postal_code"]["anyOf"][0]["maxLength"] == 20
