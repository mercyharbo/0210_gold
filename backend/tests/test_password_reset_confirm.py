from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.integrations import neon_auth
from app.main import app
from app.modules.identity.security import cookies, throttle
from app.modules.identity.services import auth_credentials
from test_authentication_contract import auth_client, auth_settings, csrf_headers
from test_authentication_db import auth_db, login

PATH = "/v1/auth/password-reset/confirm"


def example(status):
    operation = app.openapi()["paths"][PATH]["post"]
    return operation["responses"][str(status)]["content"]["application/json"]["example"]


@pytest.mark.asyncio
async def test_reset_validation_and_provider_errors(auth_client, monkeypatch):
    operation = app.openapi()["paths"][PATH]["post"]
    assert any(p["name"].lower() == "x-csrf-token" and p["required"] for p in operation["parameters"])
    payload = operation["requestBody"]["content"]["application/json"]["example"]
    headers = await csrf_headers(auth_client)
    calls = []

    async def provider(path, *, body):
        calls.append(body)
        raise neon_auth.provider_error(400, {"code": "OTP_EXPIRED"})

    monkeypatch.setattr(neon_auth, "call", provider)
    assert (await auth_client.post(PATH, json=payload)).json() == example(403)
    for code in ["12345", "abcdef", "0123456", 123456]:
        result = await auth_client.post(PATH, headers=headers, json={**payload, "code": code})
        assert result.json() == example(422)
    for password in ["lowercase1!", "UPPERCASE1!", "NoNumber!", "NoSymbol1 ", "Aa1!", "Aa1!" * 33]:
        result = await auth_client.post(PATH, headers=headers, json={**payload, "password": password})
        assert result.status_code == 422
        assert "password" in result.json()["error"]["fieldErrors"]
        assert password not in result.text
    assert calls == []
    result = await auth_client.post(PATH, headers=headers, json=payload)
    assert result.json() == example(400)
    assert calls == [{"email": payload["email"], "otp": "012345", "password": payload["password"]}]


def test_other_account_and_unconfirmed_revocation(auth_db, monkeypatch):
    harness, state = auth_db
    payload = {"email": f"{uuid4()}@example.test", "code": "012345", "password": " New-example-42! "}

    async def subject(db, email):
        return target

    monkeypatch.setattr(auth_credentials, "subject_for_email", subject)
    target = str(uuid4())

    async def scenario():
        nonlocal target
        async with AsyncClient(transport=ASGITransport(app=app, client=("192.0.2.53", 5000)), base_url="http://test") as client:
            await login(client)
            cookie = client.cookies[cookies.SESSION_COOKIE]
            headers = await csrf_headers(client)
            response = await client.post(PATH, json=payload, headers=headers)
            assert response.json() == example(200)
            assert state["calls"][-1][1]["password"] == payload["password"]
            assert client.cookies[cookies.SESSION_COOKIE] == cookie
            assert (await client.get("/v1/auth/session")).status_code == 200
            target = None
            result = await client.post(PATH, json=payload, headers=headers)
            assert result.status_code == 503
            assert result.json()["error"]["code"] == "SESSION_REVOCATION_UNCONFIRMED"

    harness.run(scenario())


def test_rejected_codes_preserve_sessions_and_limit_attempts(auth_db, monkeypatch):
    harness, _ = auth_db
    calls = []

    async def reject(*args, **kwargs):
        calls.append(True)
        raise neon_auth.provider_error(400, {"code": "INVALID_OTP"})

    async def scenario():
        async with AsyncClient(transport=ASGITransport(app=app, client=("192.0.2.53", 5000)), base_url="http://test") as client:
            await login(client)
            headers = await csrf_headers(client)
            payload = {"email": "checkout@example.invalid", "code": "123456", "password": "New-example-42!"}
            with monkeypatch.context() as patch:
                patch.setattr(neon_auth, "call", reject)
                for _ in range(throttle.ATTEMPTS["reset"]):
                    result = await client.post(PATH, json=payload, headers=headers)
                    assert result.json()["error"]["code"] == "INVALID_CODE"
                blocked = await client.post(PATH, json=payload, headers=headers)
                assert blocked.json() == example(429)
                assert 1 <= int(blocked.headers["Retry-After"]) <= throttle.WINDOW
                assert len(calls) == throttle.ATTEMPTS["reset"]
            assert (await client.get("/v1/auth/session")).status_code == 200

    harness.run(scenario())
