from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.integrations import neon_auth
from app.main import app
from app.modules.identity.security import throttle
from app.modules.identity.security.cookies import SESSION_COOKIE
from test_authentication_contract import auth_client, auth_settings, csrf_headers
from test_authentication_db import auth_db

PATH = "/v1/auth/password-reset/request"


def example(status):
    operation = app.openapi()["paths"][PATH]["post"]
    return operation["responses"][str(status)]["content"]["application/json"]["example"]


@pytest.mark.asyncio
async def test_request_contract_and_account_privacy(auth_client, monkeypatch):
    operation = app.openapi()["paths"][PATH]["post"]
    assert any(p["name"].lower() == "x-csrf-token" and p["required"] for p in operation["parameters"])
    payload = operation["requestBody"]["content"]["application/json"]["example"]
    headers = await csrf_headers(auth_client)
    calls = []

    async def provider(path, *, body):
        calls.append((path, body))
        if failure:
            raise neon_auth.provider_error(*failure)
        return neon_auth.ProviderResult({"code": "012345"}, {"session": "ignored"})

    monkeypatch.setattr(neon_auth, "call", provider)
    assert (await auth_client.post(PATH, json=payload)).json() == example(403)
    assert (await auth_client.post(PATH, headers=headers, json={})).json() == example(422)
    assert not calls
    for failure, status in [
        (None, 200),
        ((400, {"code": "USER_NOT_FOUND"}), 200),
        ((403, {"code": "EMAIL_NOT_VERIFIED"}), 200),
        ((400, {"code": "USER_ALREADY_EXISTS"}), 200),
        ((400, {}), 400),
        ((500, {}), 503),
    ]:
        response = await auth_client.post(PATH, headers=headers, json=payload)
        assert calls[-1] == ("email-otp/send-verification-otp", {**payload, "type": "forget-password"})
        assert response.status_code == status
        assert response.json() == example(status)
        assert SESSION_COOKIE not in auth_client.cookies
        assert "set-cookie" not in response.headers
        assert response.headers["cache-control"] == "no-store"

    failure = (429, {})
    response = await auth_client.post(PATH, headers=headers, json=payload)
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "AUTH_RATE_LIMITED"
    assert "retry-after" not in response.headers


def test_reset_request_budget_is_independent(auth_db):
    harness, state = auth_db

    async def scenario():
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            headers = await csrf_headers(client)
            email = f"{uuid4()}@example.test"
            for _ in range(throttle.ATTEMPTS["send_reset"]):
                response = await client.post(PATH, headers=headers, json={"email": email})
                assert response.json() == example(200)
            before = len(state["calls"])
            blocked = await client.post(PATH, headers=headers, json={"email": email.upper()})
            assert blocked.status_code == 429
            assert blocked.json() == example(429)
            assert 1 <= int(blocked.headers["Retry-After"]) <= throttle.WINDOW
            assert len(state["calls"]) == before
            other = await client.post(PATH, headers=headers, json={"email": f"{uuid4()}@example.test"})
            assert other.status_code == 200
            verify = await client.post("/v1/auth/email-verification/request", headers=headers, json={"email": email})
            assert verify.status_code == 200

    harness.run(scenario())
