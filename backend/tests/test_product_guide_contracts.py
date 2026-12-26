from unittest.mock import AsyncMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.db.session import get_db_session
from app.main import create_app
from app.modules.catalog.docs.content_docs import GUIDE_BODY, GUIDE_DATA
from app.modules.catalog.routes import guides
from app.modules.catalog.schemas.content import GuideBody, GuideData, GuidePage
from app.modules.catalog.services.guides import save_guide
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.core.permissions import ALL_PERMISSIONS
from app.schemas.envelope import ApiFailure
from app.core.errors import AppError
from gold_harness import fixture


@pytest.mark.asyncio
async def test_guide_routes_enforce_roles_and_csrf_and_return_server_messages(monkeypatch):
    app = create_app()

    async def database():
        yield None

    async def customer():
        return Profile(id="fixture", role="customer")

    async def admin():
        return Profile(id="fixture-admin", role="admin")

    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[admin_permissions] = lambda: ALL_PERMISSIONS
    saved = GuideData.model_validate(GUIDE_DATA)
    monkeypatch.setattr(guides, "save_guide", AsyncMock(return_value=saved))
    monkeypatch.setattr(guides, "read_guide", AsyncMock(return_value=saved))
    monkeypatch.setattr(guides, "list_guides", AsyncMock(return_value={"items": [saved], "total": 1, "page": 1, "page_size": 24}))
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.get("/v1/admin/product-guides")).status_code == 401
        app.dependency_overrides[current_profile] = customer
        assert (await client.get("/v1/admin/product-guides")).status_code == 403
        app.dependency_overrides[current_profile] = admin
        response = await client.get("/v1/admin/product-guides")
        assert response.status_code == 200 and response.json()["message"] == "Product guides retrieved successfully."
        response = await client.get(f"/v1/admin/product-guides/{saved.id}")
        assert response.status_code == 200 and response.json()["message"] == "Product guide retrieved successfully."
        assert (await client.get("/v1/admin/product-guides?page_size=101")).status_code == 422
        response = await client.get("/v1/admin/product-guides?kind=authenticity")
        assert response.status_code == 200
        assert guides.list_guides.await_args.args[1] == "authenticity"
        # Bearer-only writes retain the established cookie-CSRF exception; no provider request occurs.
        response = await client.post("/v1/admin/product-guides", json=GUIDE_BODY, headers={"Authorization": "Bearer fixture"})
        assert response.status_code == 201 and response.json()["message"] == "Product guide created successfully."
        response = await client.put(f"/v1/admin/product-guides/{saved.id}", json=GUIDE_BODY,
                                   headers={"Authorization": "Bearer fixture"})
        assert response.status_code == 200 and response.json()["message"] == "Product guide updated successfully."
        client.cookies.set("fmluxe_session", "fixture")
        app.dependency_overrides.pop(current_profile)
        response = await client.post("/v1/admin/product-guides", json=GUIDE_BODY)
        assert response.status_code == 403 and response.json()["error"]["code"] == "CSRF_REJECTED"
        assert guides.save_guide.await_count == 2


@pytest.mark.asyncio
async def test_guide_updates_preserve_kind_and_missing_ids_have_safe_errors():
    engine, db, session, _ = fixture()
    try:
        guide = await save_guide(session, GuideBody.model_validate(GUIDE_BODY))
        with pytest.raises(AppError) as error:
            await save_guide(session, GuideBody.model_validate(GUIDE_BODY | {"kind": "sizing"}), guide.id)
        assert error.value.code == "GUIDE_KIND_IMMUTABLE"
        await session.rollback()
        with pytest.raises(AppError) as error:
            await save_guide(session, GuideBody.model_validate(GUIDE_BODY), "00000000-0000-4000-8000-000000000099")
        assert error.value.code == "GUIDE_NOT_FOUND"
    finally:
        db.close()
        engine.dispose()


def test_openapi_guide_examples_and_security_match_contracts():
    schema = create_app().openapi()
    for path, methods in schema["paths"].items():
        if not path.startswith("/v1/admin/product-guides"):
            continue
        for method, operation in methods.items():
            assert operation["security"] == [{"HTTPBearer": []}, {"BackendSession": []}]
            status = "201" if method == "post" else "200"
            example = operation["responses"][status]["content"]["application/json"]["example"]
            (GuidePage if method == "get" and "{identifier}" not in path else GuideData).model_validate(example["data"])
            if "requestBody" in operation:
                content = operation["requestBody"]["content"]["application/json"]
                for entry in content.get("examples", {}).values():
                    GuideBody.model_validate(entry["value"])
            for code in (401, 403, 404, 409, 422, 503):
                ApiFailure.model_validate(operation["responses"][str(code)]["content"]["application/json"]["example"])
