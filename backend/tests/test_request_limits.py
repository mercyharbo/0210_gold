import logging

from httpx import ASGITransport, AsyncClient

from app.core import request_limits
from app.core.logging import SafeServerErrors
from app.main import create_app
from app.schemas.envelope import ApiFailure


async def test_peer_quota_ignores_forwarded_headers_and_recovers(monkeypatch):
    monkeypatch.setitem(request_limits.LIMITS, "write", 1)
    monkeypatch.setattr(request_limits, "monotonic", lambda: 5)
    app = create_app()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        path = "/v1/admin/inventory/sales"
        assert (await client.post(path, json={})).status_code == 401
        blocked = await client.post(path, json={}, headers={"X-Forwarded-For": "192.0.2.1"})
        assert blocked.status_code == 429 and blocked.headers["Retry-After"] == "55"
        assert blocked.headers["cache-control"] == "no-store"
        assert blocked.json()["error"]["code"] == "RATE_LIMITED"
        assert (await client.get(path)).status_code == 401
        monkeypatch.setattr(request_limits, "monotonic", lambda: 60)
        assert (await client.post(path, json={})).status_code == 401
        webhook = await client.post("/v1/webhooks/bachs", content=b"x" * 262145)
        assert webhook.status_code == 413 and webhook.json()["error"]["code"] == "WEBHOOK_TOO_LARGE"


async def test_streamed_body_cap_and_documentation():
    async def chunks():
        yield b" " * request_limits.MAX_BODY
        yield b"{}"

    app = create_app()
    path = "/v1/auth/login"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post(path, content=chunks(), headers={"Content-Type": "application/json"})
        assert response.status_code == 413
        assert response.headers["x-content-type-options"] == "nosniff"
        assert response.headers["cache-control"] == "no-store"
    schema = app.openapi()
    responses = schema["paths"][path]["post"]["responses"]
    assert responses["413"]["content"]["application/json"]["example"] == response.json()
    assert "ApiFailure" in schema["components"]["schemas"]
    assert "Retry-After" in responses["429"]["headers"]
    assert "10 attempts" in responses["429"]["description"]
    ApiFailure.model_validate(responses["429"]["content"]["application/json"]["example"])


async def test_credentials_disable_caching_and_logs_omit_secrets(caplog, monkeypatch):
    app = create_app()
    monkeypatch.setattr(request_limits.logger, "handlers", [caplog.handler])

    @app.get("/v1/example")
    async def example():
        return {"ok": True}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/v1/example", headers={"Authorization": "Bearer sample-secret"})
        assert response.headers["cache-control"] == "no-store"
        assert response.headers["referrer-policy"] == "no-referrer"
        with caplog.at_level(logging.INFO):
            await client.get("/v1/admin/inventory/sales?reference=private-value")
    assert "security decision" in caplog.text
    assert "private-value" not in caplog.text and "sample-secret" not in caplog.text


def test_server_tracebacks_do_not_leak_values():
    failure = RuntimeError("private-value")
    record = logging.LogRecord("uvicorn.error", logging.ERROR, "example", 1, "Exception in ASGI application",
                               (), (RuntimeError, failure, None))
    assert SafeServerErrors().filter(record)
    assert "private-value" not in logging.Formatter().format(record)
