from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.errors import AppError
from app.core.permissions import ALL_PERMISSIONS, PERMISSIONS
from app.db.session import get_db_session
from app.main import create_app
from app.modules.identity.models.profile import Profile, ProfilePermission
from app.modules.identity.schemas.admin_access import AccessBody
from app.modules.identity.services import admin_access
from app.modules.identity.services.identity import admin_permissions, current_profile, effective_permissions
from gold_harness import fixture

# Personal or access-management routes that deliberately use role checks instead of a module permission.
ROLE_ONLY = {"/v1/admin/auth-check", "/v1/admin/access", "/v1/admin/users", "/v1/admin/users/{identifier}/access",
             "/v1/admin/notifications", "/v1/admin/notifications/{identifier}", "/v1/admin/notifications/read-all"}


@pytest.fixture
def api():
    app = create_app()
    state = SimpleNamespace(profile=SimpleNamespace(id="actor", role="admin"), granted=frozenset())

    async def database():
        yield SimpleNamespace()

    async def identity():
        return state.profile

    app.dependency_overrides[get_db_session] = database
    app.dependency_overrides[current_profile] = identity
    app.dependency_overrides[admin_permissions] = lambda: state.granted
    with TestClient(app) as client:
        yield client, state


def test_every_admin_route_enforces_a_declared_permission(api):
    client, _ = api
    for path, operations in client.app.openapi()["paths"].items():
        if path.startswith("/v1/admin") and path not in ROLE_ONLY:
            for method, operation in operations.items():
                assert operation.get("x-required-permissions"), f"{method.upper()} {path} has no permission"
                assert "Required permission" in operation["description"]


def test_migration_seed_matches_the_permission_catalogue():
    # The migration freezes its own copy so later catalogue edits cannot rewrite history.
    source = open("alembic/versions/0011_admin_permissions.py").read()
    later = {"orders.manage_refunds", "orders.manage_procurement", "inventory.view",
             "inventory.record_sales", "inventory.adjust", "inventory.reports"}
    assert later <= set(PERMISSIONS)
    assert all(f'"{key}"' not in source for key in later)
    assert all(f'"{key}"' in source for key in set(PERMISSIONS) - later)


def test_access_body_rules():
    assert AccessBody(role="admin", permissions=["orders.view", "orders.manage_delivery"]).permissions
    assert AccessBody(role="customer", permissions=[]).role == "customer"
    invalid = [
        {"role": "super_admin", "permissions": []},
        {"role": "admin"},
        {"role": "admin", "permissions": []},
        {"role": "admin", "permissions": ["orders.view", "orders.view"]},
        {"role": "admin", "permissions": ["orders.manage_delivery"]},
        {"role": "admin", "permissions": ["orders.delete"]},
        {"role": "customer", "permissions": ["orders.view"]},
        {"role": "admin", "permissions": ["orders.view"], "name": "Not allowed"},
    ]
    for body in invalid:
        with pytest.raises(ValidationError):
            AccessBody.model_validate(body)


def test_denied_without_permission_and_allowed_with_it(api):
    client, state = api
    assert client.get("/v1/admin/products").status_code == 403
    assert client.get("/v1/admin/orders").json()["error"]["message"] == "You do not have permission to do this."

    state.granted = frozenset({"customers.view_order_history"})
    assert client.get("/v1/admin/orders").status_code == 403  # full order list needs orders.view

    state.granted = frozenset({"reviews.view", "reviews.reject"})
    review = "/v1/admin/reviews/00000000-0000-4000-8000-000000000001"
    assert client.patch(review, json={"status": "approved"}).status_code == 403
    bulk = {"status": "approved", "review_ids": ["00000000-0000-4000-8000-000000000001"]}
    assert client.post("/v1/admin/reviews/bulk-moderate", json=bulk).status_code == 403

    state.granted = frozenset({"products.view", "products.edit"})
    upload = {"kind": "banner", "content_type": "image/png", "size": 10}
    assert client.post("/v1/admin/media/uploads", json=upload).status_code == 403

    state.profile.role = "customer"
    state.granted = ALL_PERMISSIONS
    assert client.get("/v1/admin/products").status_code == 403


def test_access_reads_and_super_admin_boundary(api):
    client, state = api
    state.granted = frozenset({"orders.view", "dashboard.view"})
    body = client.get("/v1/admin/access").json()
    assert body["message"] == "Access loaded."
    assert body["data"] == {"id": "actor", "role": "admin", "permissions": ["dashboard.view", "orders.view"]}

    assert client.get("/v1/admin/users").status_code == 403
    payload = {"role": "admin", "permissions": ["orders.view"]}
    denied = client.put("/v1/admin/users/someone/access", json=payload).json()
    assert denied["error"]["message"] == "Only a super admin can manage user access."

    state.profile.role = "super_admin"
    invalid = client.put("/v1/admin/users/someone/access", json={"role": "admin", "permissions": ["orders.edit"]})
    assert invalid.status_code == 422 and "permissions.0" in invalid.json()["error"]["fieldErrors"]
    missing_view = client.put("/v1/admin/users/someone/access", json={"role": "admin", "permissions": ["orders.manage_delivery"]})
    assert "permissions" in missing_view.json()["error"]["fieldErrors"]
    assert client.get("/v1/admin/users?role=owner").status_code == 422


@pytest.mark.asyncio
async def test_listing_effective_permissions_and_updates():
    engine, db, session, _ = fixture()
    try:
        db.add_all([
            Profile(id="boss", name="Zara Boss", email="boss@example.com", role="super_admin"),
            Profile(id="ada", name="Ada Okafor", email="ada@example.com", role="admin"),
            Profile(id="ben", name="Ben 100%_", email="ben@example.com", role="customer"),
            ProfilePermission(profile_id="ada", permission="orders.view"),
            ProfilePermission(profile_id="ada", permission="retired.permission"),
        ])
        db.commit()
        boss, ada, ben = (db.get(Profile, key) for key in ("boss", "ada", "ben"))

        assert await effective_permissions(session, boss) == ALL_PERMISSIONS
        assert await effective_permissions(session, ada) == {"orders.view"}  # unknown stored keys are ignored
        assert await effective_permissions(session, ben) == frozenset()

        page = await admin_access.user_page(session, 1, 24, None, None)
        assert page["total"] == 3 and [item.id for item in page["items"]] == ["ada", "ben", "boss"]
        assert page["items"][2].permissions == list(PERMISSIONS)
        assert (await admin_access.user_page(session, 1, 24, "100%_", None))["total"] == 1
        assert (await admin_access.user_page(session, 1, 24, "100%", "admin"))["total"] == 0
        assert (await admin_access.user_page(session, 2, 2, None, None))["items"][0].id == "boss"

        promoted = await admin_access.update_access(
            session, boss, "ben", AccessBody(role="admin", permissions=["reviews.view", "reviews.approve"]))
        assert promoted.role == "admin" and promoted.permissions == ["reviews.view", "reviews.approve"]
        assert await effective_permissions(session, db.get(Profile, "ben")) == {"reviews.view", "reviews.approve"}

        revoked = await admin_access.update_access(session, boss, "ada", AccessBody(role="customer", permissions=[]))
        assert revoked.role == "customer" and revoked.permissions == []
        assert db.query(ProfilePermission).filter_by(profile_id="ada").count() == 0
        assert db.get(Profile, "ada") is not None  # the account itself is kept

        cases = [(boss, "boss", "ACCESS_CHANGE_FORBIDDEN"), (ben, "ben", "ACCESS_CHANGE_FORBIDDEN"),
                 (ben, "boss", "ACCESS_CHANGE_FORBIDDEN"), (boss, "missing", "USER_NOT_FOUND")]
        for actor, target, code in cases:
            with pytest.raises(AppError) as error:
                await admin_access.update_access(session, actor, target, AccessBody(role="customer", permissions=[]))
            assert error.value.code == code
    finally:
        db.close()
        engine.dispose()

@pytest.mark.asyncio
async def test_media_actions_check_the_stored_kind_before_storage():
    from unittest.mock import AsyncMock
    from app.modules.media.services.media import allowed_kinds, complete_upload, delete_media

    granted = frozenset({"categories.edit", "categories.view"})
    assert allowed_kinds(granted) == {"category"}
    session = SimpleNamespace(scalar=AsyncMock(return_value=SimpleNamespace(kind="product")))
    for action in (complete_upload, delete_media):
        with pytest.raises(AppError) as error:
            await action(session, "image", granted, **({"owner_id": "staff"} if action is complete_upload else {}))
        assert error.value.code == "FORBIDDEN"
