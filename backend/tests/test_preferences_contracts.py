from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.modules.customers.docs.account_docs import ACCOUNT_MESSAGES
from app.core.errors import AppError
from app.db.session import get_db_session
from app.main import create_app
from app.modules.customers.schemas.account import PreferencesBody
from app.modules.customers.services import account
from app.modules.identity.services.identity import current_profile

ID = "00000000-0000-4000-8000-000000000001"


@pytest.fixture
def api(monkeypatch):
    app = create_app()

    async def database():
        yield SimpleNamespace()

    async def customer():
        return SimpleNamespace(id="owner")

    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = customer
    read = AsyncMock(return_value={"category_ids": [ID]})
    write = AsyncMock(return_value={"category_ids": []})
    monkeypatch.setattr(account, "preferences", read)
    monkeypatch.setattr(account, "replace_preferences", write)
    with TestClient(app) as client:
        yield client, read, write


def test_read_and_explicit_clear_return_messages_and_owned_data(api):
    client, read, write = api
    response = client.get("/v1/account/category-preferences").json()
    assert response["data"] == {"category_ids": [ID]}
    assert response["message"] == ACCOUNT_MESSAGES["getCategoryPreferences"]
    assert read.await_args.args[1] == "owner"
    response = client.put("/v1/account/category-preferences", json={"category_ids": []}).json()
    assert response["data"] == {"category_ids": []}
    assert response["message"] == ACCOUNT_MESSAGES["replaceCategoryPreferences"]
    assert write.await_args.args[1] == "owner"


@pytest.mark.parametrize("body", [{}, {"category_ids": None}, {"category_ids": [ID, ID]},
    {"category_ids": ["not-a-uuid"]}, {"category_ids": [ID] * 101}])
def test_invalid_payloads_never_start_replacement(api, body):
    client, _, write = api
    response = client.put("/v1/account/category-preferences", json=body)
    assert response.status_code == 422
    assert any(field.startswith("category_ids") for field in response.json()["error"]["fieldErrors"])
    write.assert_not_awaited()


def test_authentication_verification_and_csrf_are_required(api):
    client, _, write = api
    client.app.dependency_overrides.pop(current_profile)
    assert client.get("/v1/account/category-preferences").status_code == 401
    assert client.put("/v1/account/category-preferences", json={"category_ids": []}).status_code == 401
    client.cookies.set("fmluxe_session", "opaque-test-cookie")
    assert client.put("/v1/account/category-preferences", json={"category_ids": []}).status_code == 403
    client.cookies.clear()

    async def unverified():
        raise AppError(code="EMAIL_NOT_VERIFIED", message="Verify your email before continuing.", status_code=403)

    client.app.dependency_overrides[current_profile] = unverified
    assert client.get("/v1/account/category-preferences").status_code == 403
    write.assert_not_awaited()


def test_swagger_required_field_limits_examples_security_and_messages(api):
    client, _, _ = api
    schema = client.app.openapi()
    body_schema = schema["components"]["schemas"]["PreferencesBody"]
    assert "category_ids" in body_schema["required"]
    assert body_schema["properties"]["category_ids"]["maxItems"] == 100
    for method, operation_id in [("get", "getCategoryPreferences"), ("put", "replaceCategoryPreferences")]:
        operation = schema["paths"]["/v1/account/category-preferences"][method]
        assert operation["security"]
        example = operation["responses"]["200"]["content"]["application/json"]["example"]
        assert example["message"] == ACCOUNT_MESSAGES[operation_id]
        PreferencesBody.model_validate(example["data"])
    operation = schema["paths"]["/v1/account/category-preferences"]["put"]
    assert {"Origin", "X-CSRF-Token"} <= {item["name"] for item in operation["parameters"]}
    required = operation["responses"]["422"]["content"]["application/json"]["examples"]["required"]["value"]
    actual = client.put("/v1/account/category-preferences", json={}).json()
    assert actual == required


@pytest.mark.asyncio
async def test_read_filters_active_memberships_for_the_owner_without_writes():
    session = SimpleNamespace(scalars=AsyncMock(return_value=SimpleNamespace(all=lambda: [ID])))
    assert await account.preferences(session, "owner") == {"category_ids": [ID]}
    query = session.scalars.await_args.args[0]
    sql = str(query)
    assert "JOIN catalog_categories" in sql and "catalog_categories.is_active IS true" in sql
    assert "catalog_category_preferences.profile_id" in sql
    assert "owner" in query.compile().params.values()


@pytest.mark.asyncio
async def test_unknown_or_inactive_categories_cannot_erase_existing_preferences(monkeypatch):
    monkeypatch.setattr(account, "lock_customer", AsyncMock())
    session = SimpleNamespace(scalars=AsyncMock(return_value=SimpleNamespace(all=lambda: [])),
        execute=AsyncMock(), commit=AsyncMock())
    with pytest.raises(AppError) as failure:
        await account.replace_preferences(session, "owner", PreferencesBody(category_ids=[UUID(ID)]))
    assert failure.value.code == "INVALID_CATEGORY"
    assert failure.value.field_errors == {"category_ids": ["Choose active, existing categories."]}
    session.execute.assert_not_awaited()
    session.commit.assert_not_awaited()


@pytest.mark.asyncio
async def test_explicit_empty_replacement_clears_only_the_owner(monkeypatch):
    lock = AsyncMock()
    monkeypatch.setattr(account, "lock_customer", lock)
    session = SimpleNamespace(scalars=AsyncMock(return_value=SimpleNamespace(all=lambda: [])),
        execute=AsyncMock(), add_all=lambda rows: None, commit=AsyncMock())
    assert await account.replace_preferences(session, "owner", PreferencesBody(category_ids=[])) == {"category_ids": []}
    query = session.execute.await_args.args[0]
    assert "owner" in query.compile().params.values()
    lock.assert_awaited_once_with(session, "owner")
    session.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_valid_replacement_inserts_only_requested_owned_memberships(monkeypatch):
    monkeypatch.setattr(account, "lock_customer", AsyncMock())
    inserted = []
    session = SimpleNamespace(scalars=AsyncMock(return_value=SimpleNamespace(all=lambda: [ID])),
        execute=AsyncMock(), add_all=lambda rows: inserted.extend(rows), commit=AsyncMock())
    assert await account.replace_preferences(session, "owner", PreferencesBody(category_ids=[UUID(ID)])) == {"category_ids": [ID]}
    assert [(row.profile_id, row.category_id) for row in inserted] == [("owner", ID)]
    session.commit.assert_awaited_once()
