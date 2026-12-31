from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.integrations import neon_auth
from app.main import app
from app.modules.identity.security import throttle
from app.modules.identity.security.cookies import SESSION_COOKIE
from test_authentication_contract import auth_client, auth_settings, csrf_headers
from test_authentication_db import auth_db

CONFIRM = "/v1/auth/email-verification/confirm"
SEND = "/v1/auth/email-verification/request"


def example(route, status):
    responses = app.openapi()["paths"][route]["post"]["responses"]
    return responses[str(status)]["content"]["application/json"]["example"]


@pytest.mark.asyncio
async def test_verification_contract(auth_client, monkeypatch):
    calls = []

    async def provider(path, *, body):
        calls.append(body)
        if path.endswith("send-verification-otp"):
            raise neon_auth.provider_error(400, {"code": "USER_NOT_FOUND"})
        if body["otp"] == "012345":
            raise neon_auth.provider_error(400, {"code": "OTP_EXPIRED"})
        raise neon_auth.provider_error(400, {"code": "INVALID_OTP"})

    monkeypatch.setattr(neon_auth, "call", provider)
    headers = await csrf_headers(auth_client)
    for route in [SEND, CONFIRM]:
        operation = app.openapi()["paths"][route]["post"]
        assert any(p["name"].lower() == "x-csrf-token" and p["required"] for p in operation["parameters"])
        body = operation["requestBody"]["content"]["application/json"]["example"]
        response = await auth_client.post(route, json=body)
        assert response.json() == example(route, 403)
        response = await auth_client.post(route, headers=headers, json=body)
        assert response.json() == example(route, 400 if route == CONFIRM else 200)
    assert calls[-1]["otp"] == "012345"
    for code in ["12345", "1234567", "ABC123", 123456, "１２３４５６"]:
        response = await auth_client.post(CONFIRM, headers=headers, json={**body, "code": code})
        assert response.json() == example(CONFIRM, 422)
    assert len(calls) == 2
    response = await auth_client.post(CONFIRM, headers=headers, json={**body, "code": "111111"})
    assert response.json()["error"]["code"] == "INVALID_CODE"
    assert SESSION_COOKIE not in auth_client.cookies


def test_verification_limit_does_not_block_resend(auth_db):
    harness, state = auth_db

    async def scenario():
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            headers = await csrf_headers(client)
            email = f"{uuid4()}@example.test"
            body = {"email": email, "code": "001234"}
            for _ in range(throttle.ATTEMPTS["verify"]):
                response = await client.post(CONFIRM, headers=headers, json=body)
                assert response.json() == example(CONFIRM, 200)
                assert SESSION_COOKIE not in client.cookies
            before = len(state["calls"])
            blocked = await client.post(CONFIRM, headers=headers, json={**body, "email": email.upper()})
            assert blocked.json() == example(CONFIRM, 429)
            assert 1 <= int(blocked.headers["Retry-After"]) <= throttle.WINDOW
            assert len(state["calls"]) == before
            resend = await client.post(SEND, headers=headers, json={"email": email})
            assert resend.json() == example(SEND, 200)

    harness.run(scenario())
