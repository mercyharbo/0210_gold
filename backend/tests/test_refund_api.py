from unittest.mock import AsyncMock

import httpx
import pytest

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.session import get_db_session
from app.integrations import bachs_refunds
from app.main import create_app
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.payments.routes.refunds import EXAMPLE, refunds
from app.modules.payments.schemas.refunds import RefundData
from app.schemas.envelope import ApiFailure, ApiSuccess


async def test_refund_permission_csrf_and_server_owned_amount(monkeypatch):
    app = create_app()
    granted = {"orders.view", "orders.manage_delivery", "orders.reconcile_payments"}
    app.dependency_overrides[get_db_session] = lambda: None
    app.dependency_overrides[current_profile] = lambda: Profile(id="staff", role="admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset(granted)
    start = AsyncMock(return_value=RefundData.model_validate(EXAMPLE))
    monkeypatch.setattr(refunds, "start", start)
    path = f"/v1/admin/refunds/{EXAMPLE['order_id']}"
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.post(path, json={})).status_code == 403
        granted.add("orders.manage_refunds")
        for payload in ({"amount": "1"}, {"status": "confirmed"}, {"provider_id": "rfnd_bad"}):
            assert (await client.post(path, json=payload)).status_code == 422
        result = await client.post(path, json={})
        assert result.json()["message"] == "Bachs is processing the refund."
        assert start.await_args.args[-1] == "staff"
        app.dependency_overrides.pop(current_profile)
        assert (await client.get(path)).status_code == 401
        client.cookies.set("fmluxe_session", "fixture")
        assert (await client.post(path, json={})).status_code == 403
        start.assert_awaited_once()


def test_openapi():
    paths = create_app().openapi()["paths"]
    routes = [route for path, methods in paths.items() if "/admin/refunds/" in path for route in methods.values()]
    assert len(routes) == 3
    for route in routes:
        assert route["x-required-permissions"] == ["orders.manage_refunds"]
        assert route["security"] == [{"HTTPBearer": []}, {"BackendSession": []}]
        for status, response in route["responses"].items():
            model = ApiSuccess[RefundData] if status == "200" else ApiFailure
            model.model_validate(response["content"]["application/json"]["example"])


async def test_sandbox_only_rest_contract(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "bachs_organization_id", "acct_example")
    monkeypatch.setattr(settings, "bachs_api_key", "sk_live_fixture")
    with pytest.raises(AppError):
        await bachs_refunds.submit("ch_fixture", "ref")
    monkeypatch.setattr(settings, "bachs_api_key", "sk_sandbox_fixture")
    post = AsyncMock(return_value=httpx.Response(201, json={"status": "processing"},
                                                request=httpx.Request("POST", "https://example.test")))
    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    await bachs_refunds.submit("ch_fixture", "ref")
    payload = post.await_args.kwargs["json"]
    assert payload["charge_id"] == "ch_fixture" and "amount" not in payload
    assert payload["reference"] == payload["idempotency_key"] == "ref"
