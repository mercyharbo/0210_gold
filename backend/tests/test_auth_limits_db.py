import asyncio
from datetime import timedelta
from pathlib import Path
import runpy
from uuid import uuid4

from alembic.migration import MigrationContext
from alembic.operations import Operations
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, text

from app.core.errors import AppError
from app.integrations import neon_auth
from app.main import app
from app.modules.identity.models.auth_session import AuthLimit, AuthSession
from app.modules.identity.security import cookies, throttle
from test_authentication_db import auth_db, login
from test_authentication_contract import csrf_headers


def test_parallel_attempts_share_an_atomic_limit(auth_db):
    harness, _ = auth_db

    async def attempt(email):
        async with harness.factory() as db:
            try:
                await throttle.check_attempt(db, "send_reset", email)
                return 200
            except AppError as error:
                assert error.code == "AUTH_RATE_LIMITED"
                return error.status_code

    async def scenario():
        email = f"{uuid4()}@example.test"
        outcomes = await asyncio.gather(*(attempt(email if i % 2 else email.upper()) for i in range(9)))
        assert sorted(outcomes) == [200] * 3 + [429] * 6
        async with harness.factory() as db:
            row = await db.scalar(select(AuthLimit).where(AuthLimit.hits == 3))
            assert len(row.bucket) == 64 and "@" not in row.bucket
            row.expires_at = cookies.now() - timedelta(seconds=1)
            await db.commit()
        assert await attempt(email) == 200

    harness.run(scenario())


def test_limited_requests_stop_before_provider(auth_db):
    harness, state = auth_db

    async def scenario():
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            headers = await csrf_headers(client)
            for index in range(4):
                response = await client.post("/v1/auth/password-reset/request", headers=headers,
                                             json={"email": "example@example.test"})
                assert response.status_code == (200 if index < 3 else 429)
                operation = app.openapi()["paths"]["/v1/auth/password-reset/request"]["post"]
                example = operation["responses"][str(response.status_code)]["content"]["application/json"]["example"]
                assert response.json() == example
            assert len(state["calls"]) == 3
            assert response.headers["Retry-After"] == "600"
            assert response.json()["error"]["code"] == "AUTH_RATE_LIMITED"
            assert response.headers["Cache-Control"] == "no-store"

    harness.run(scenario())


def test_session_revoked_during_provider_lookup(auth_db, monkeypatch):
    harness, _ = auth_db
    original = neon_auth.call

    async def scenario():
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            await login(client)
            token = cookies.digest(client.cookies[cookies.SESSION_COOKIE])

            async def revoke(*args, **kwargs):
                async with harness.factory() as db:
                    await db.delete(await db.get(AuthSession, token))
                    await db.commit()
                return await original(*args, **kwargs)

            monkeypatch.setattr(neon_auth, "call", revoke)
            response = await client.get("/v1/auth/session")
            assert response.status_code == 401 and response.json()["error"]["code"] == "INVALID_SESSION"

    harness.run(scenario())


def test_limit_migration_round_trip(commerce_database):
    harness = commerce_database
    migration = runpy.run_path(str(Path(__file__).parents[1] / "alembic/versions/0018_auth_limits.py"))

    def apply(connection):
        schema = "limit_test_" + uuid4().hex
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
        connection.execute(text(f'SET LOCAL search_path TO "{schema}"'))
        with Operations.context(MigrationContext.configure(connection)):
            migration["upgrade"]()
            assert connection.scalar(text("SELECT count(*) FROM auth_request_limits")) == 0
            migration["downgrade"]()
            assert connection.scalar(text("SELECT to_regclass('auth_request_limits')")) is None

    async def scenario():
        async with harness.root_engine.connect() as connection:
            await connection.run_sync(apply)
            await connection.rollback()

    harness.run(scenario())
