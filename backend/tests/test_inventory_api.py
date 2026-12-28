from unittest.mock import AsyncMock

import httpx
from pydantic import TypeAdapter

from app.db.session import get_db_session
from app.main import create_app
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.inventory.docs import ledger as docs
from app.modules.inventory.routes import ledger
from app.modules.inventory.schemas.ledger import SaleData
from app.schemas.envelope import ApiFailure

ROOT = "/v1/admin/inventory"


async def test_batch_sales_require_valid_contact_payment_and_distinct_selections(monkeypatch):
    app = create_app()
    permissions = {"inventory.record_sales"}
    app.dependency_overrides[get_db_session] = lambda: None
    app.dependency_overrides[current_profile] = lambda: Profile(id="staff", role="admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset(permissions)
    saved = SaleData.model_validate(docs.BATCH_RESULT)
    save = AsyncMock(return_value=saved)
    monkeypatch.setattr(ledger, "write", save)
    monkeypatch.setattr(ledger, "sale_history", AsyncMock(return_value={
        "summary": docs.SALES_PAGE["summary"],
        "items": [saved.model_copy(deep=True)], "page": 1, "page_size": 20, "total": 1,
    }))
    headers = {"Idempotency-Key": "batch-001"}
    path = ROOT + "/sales"
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.get(path)).status_code == 403
        first = docs.BATCH["items"][0]
        gold = first | {"item": first["item"] | {"gold_option_id": docs.ID}}
        duplicate = gold | {"item": gold["item"] | {"karat": "18k"}}
        for fields in ({"items": []}, {"items": [first, first]}, {"items": [first] * 101}, {"items": [gold, duplicate]},
                       {"customer": {}}, {"customer": {"name": "   "}}, {"customer": {"email": "bad"}},
                       {"customer": {"phone": "-------"}}, {"customer": {"bank": "no"}},
                       {"amount": "190000.01"}, {"amount": "0"}, {"amount": "1.005"}, {"item": first["item"]}):
            response = await client.post(path, json=docs.BATCH | fields, headers=headers)
            assert response.status_code == 422
        save.assert_not_awaited()
        response = await client.post(path, json=docs.BATCH, headers=headers)
        assert response.status_code == 200 and "no-store" in response.headers["cache-control"]
        assert response.json()["data"] == saved.model_dump(mode="json")
        assert save.await_args.args[1].customer.name == "Example buyer"
        permissions.add("inventory.view")
        history = await client.get(path)
        assert history.json()["data"]["items"][0]["customer"]["email"] == "buyer@example.test"
        permissions.remove("inventory.record_sales")
        history = await client.get(path)
        assert history.json()["data"]["items"][0]["customer"] is None
        assert "buyer@example.test" not in history.text
        assert "no-store" in history.headers["cache-control"]
        assert (await client.post(path, json=docs.BATCH, headers=headers)).status_code == 403
        save.assert_awaited_once()


async def test_staff_permissions_and_validation(monkeypatch):
    app = create_app()
    granted = {"inventory.view"}
    app.dependency_overrides[get_db_session] = lambda: None
    app.dependency_overrides[current_profile] = lambda: Profile(id="staff", role="admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset(granted)
    save = AsyncMock(return_value=SaleData.model_validate(docs.SALE))
    monkeypatch.setattr(ledger, "write", save)
    headers = {"Idempotency-Key": "sale-001"}
    path = ROOT + "/sales"
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.post(path, json=docs.CREATE, headers=headers)).status_code == 403
        granted.add("inventory.record_sales")
        assert (await client.post(path, json=docs.CREATE)).status_code == 422
        for fields in ({"amount": "0"}, {"amount": "150001"}, {"status": "paid"}, {"channel": "website"}):
            assert (await client.post(path, json=docs.CREATE | fields, headers=headers)).status_code == 422
        response = await client.post(path, json=docs.CREATE, headers=headers)
        assert response.json()["message"] == "External sale recorded."
        assert save.await_args.args[-2:] == ("sale-001", "staff")
        assert (await client.post(ROOT + "/adjustments", json=docs.ADJUST, headers=headers)).status_code == 403
        assert (await client.get(ROOT + "/channels")).status_code == 403
        app.dependency_overrides.pop(current_profile)
        assert (await client.get(path)).status_code == 401
        client.cookies.set("fmluxe_session", "fixture")
        assert (await client.post(path, json=docs.CREATE, headers=headers)).status_code == 403
        save.assert_awaited_once()


def test_inventory_examples_and_security():
    paths = create_app().openapi()["paths"]
    assert len(ledger.router.routes) == 7
    for route in ledger.router.routes:
        method = next(iter(route.methods)).lower()
        operation = paths["/v1" + route.path][method]
        assert operation["x-required-permissions"][0].startswith("inventory.")
        assert operation["security"] == [{"HTTPBearer": []}, {"BackendSession": []}]
        for code, response in operation["responses"].items():
            model = route.response_model if code == "200" else ApiFailure
            model.model_validate(response["content"]["application/json"]["example"])
        if method == "post":
            for example in operation["requestBody"]["content"]["application/json"]["schema"]["examples"]:
                TypeAdapter(route.dependant.body_params[0].field_info.annotation).validate_python(example)
