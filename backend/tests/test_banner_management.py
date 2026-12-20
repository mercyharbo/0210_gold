from app.core.permissions import ALL_PERMISSIONS
from app.modules.identity.services.identity import admin_permissions
from datetime import datetime, timezone
from io import BytesIO
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from PIL import Image
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session as DatabaseSession
from sqlalchemy.pool import StaticPool
from app.main import create_app
from app.db.base import Base
from app.db.session import get_db_session
from app.modules.catalog.models.catalog import Banner
from app.modules.media.models.media import Media, MediaLink
from app.modules.catalog.schemas.catalog import BannerBody, BannerData
from app.schemas.envelope import ApiSuccess
from app.modules.identity.services.identity import current_profile
from app.modules.media.services import media
from gold_harness import Adapter


@pytest.fixture
def banners():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = DatabaseSession(engine, expire_on_commit=False)

    class Session(Adapter):
        async def delete(self, row):
            self.db.delete(row)

    session = Session(db)
    app = create_app()

    async def database():
        yield session

    async def admin():
        return SimpleNamespace(id="test-admin", role="admin")

    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = admin
    app.dependency_overrides[admin_permissions] = lambda: ALL_PERMISSIONS  # holds every permission
    image = Media(id=str(uuid4()), object_key="banner/example.webp", kind="banner", owner_id="test-admin",
                  content_type="image/webp", size=32, complete=True)
    db.add(image)
    db.commit()
    with TestClient(app) as client:
        yield client, db, app, image
    db.close()
    engine.dispose()


def payload(image, **changes):
    return dict(title="Collection", description="Explore our collection.", route="/shop",
                images=[{"media_id": image.id, "alt": "Gold jewellery on gray"}]) | changes


def test_crud_visibility_messages_order_and_media_retention(banners):
    client, db, _, image = banners
    created = client.post("/v1/admin/banners", json=payload(image))
    assert created.status_code == 201
    assert created.json()["message"] == "Banner created successfully."
    saved = created.json()["data"]
    assert saved["is_active"] is False
    assert client.get("/v1/catalog/banners").json()["data"] == []
    identifier = saved["id"]
    updated = client.put(f"/v1/admin/banners/{identifier}", json=payload(image, is_active=True, sort_order=2))
    assert updated.json()["message"] == "Banner updated successfully."
    ids = [str(uuid4()), str(uuid4())]
    date = datetime(2026, 12, 4, tzinfo=timezone.utc)
    for other in ids:
        db.add(Banner(id=other, title="Another", description="Saved", route="/collections",
                      is_active=True, sort_order=1, created_at=date, updated_at=date))
        db.add(MediaLink(media_id=image.id, banner_id=other, alt="Banner image", position=0))
    db.commit()
    admin_rows = client.get("/v1/admin/banners").json()["data"]
    public_rows = client.get("/v1/catalog/banners").json()["data"]
    assert [row["id"] for row in admin_rows] == sorted(ids) + [identifier]
    assert [row["id"] for row in public_rows] == sorted(ids) + [identifier]
    assert client.get(f"/v1/admin/banners/{identifier}").json()["message"] == "Banner retrieved successfully."
    invalid = client.put(f"/v1/admin/banners/{identifier}", json=payload(image, images=[]))
    assert invalid.status_code == 422
    assert client.get(f"/v1/admin/banners/{identifier}").json()["data"]["images"][0]["media_id"] == image.id
    assert client.delete(f"/v1/admin/banners/{identifier}").json()["message"] == "Banner deleted successfully."
    assert db.get(Media, image.id) is not None
    assert client.get(f"/v1/admin/banners/{identifier}").status_code == 404


def test_roles_csrf_and_field_constraints(banners):
    client, _, app, image = banners
    for changes in [{"route": "//external.invalid"}, {"route": "https://external.invalid"},
                    {"title": " "}, {"description": "x" * 5001}, {"sort_order": -1}, {"sort_order": 2147483648}]:
        with pytest.raises(ValidationError):
            BannerBody(**payload(image, **changes))
    app.dependency_overrides.pop(current_profile)
    client.cookies.set("fmluxe_session", "opaque-test")
    assert client.post("/v1/admin/banners", json=payload(image)).status_code == 403
    assert client.post("/v1/admin/media/uploads", json={"kind": "banner", "content_type": "image/webp", "size": 32}).status_code == 403
    client.cookies.clear()

    async def customer():
        return SimpleNamespace(id="test-customer", role="customer")

    app.dependency_overrides[current_profile] = customer
    assert client.get("/v1/admin/banners").status_code == 403
    assert client.get("/v1/catalog/banners").status_code == 200
    app.dependency_overrides.pop(current_profile)
    assert client.get("/v1/admin/banners").status_code == 401


def test_upload_limits_completion_and_swagger_examples(banners, monkeypatch):
    client, _, app, _ = banners
    storage = AsyncMock(return_value="https://storage.example.invalid/pending/upload")
    monkeypatch.setattr(media, "storage_call", storage)
    response = client.post("/v1/admin/media/uploads", json={"kind": "banner", "content_type": "image/webp", "size": 8 * 1024 * 1024})
    assert response.status_code == 201 and response.json()["message"] == "Image upload authorized."
    assert client.post("/v1/admin/media/uploads", json={"kind": "product", "content_type": "image/webp", "size": 8 * 1024 * 1024}).status_code == 422
    assert client.post("/v1/admin/media/uploads", json={"kind": "banner", "content_type": "image/webp", "size": 8 * 1024 * 1024 + 1}).status_code == 422
    image = BytesIO()
    Image.new("RGB", (8, 8)).save(image, format="WEBP")
    size = image.tell()
    image.seek(0)
    storage.reset_mock()
    response = client.post("/v1/admin/media/uploads", json={"kind": "banner", "content_type": "image/webp", "size": size})
    storage.side_effect = [{"ContentLength": size, "ContentType": "image/webp", "ETag": "fixture"},
                           {"Body": image}, {}, {}]
    identifier = response.json()["data"]["media_id"]
    complete = client.post(f"/v1/admin/media/{identifier}/complete")
    assert complete.status_code == 200 and complete.json()["message"] == "Image uploaded and validated."
    assert client.post(f"/v1/admin/media/{identifier}/complete").status_code == 200
    assert storage.await_count == 5  # Authorization plus one completion, no storage work on replay.
    schema = app.openapi()
    for method, path, status, model in [
        ("post", "/v1/admin/banners", "201", ApiSuccess[BannerData]),
        ("get", "/v1/admin/banners", "200", ApiSuccess[list[BannerData]]),
    ]:
        example = schema["paths"][path][method]["responses"][status]["content"]["application/json"]["example"]
        assert example["message"]
        model.model_validate(example)
    assert schema["components"]["schemas"]["BannerBody"]["properties"]["is_active"]["default"] is False
