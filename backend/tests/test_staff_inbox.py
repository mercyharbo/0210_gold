from types import SimpleNamespace
from datetime import datetime, timezone
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.main import create_app
from app.db.session import get_db_session
from app.modules.identity.services.identity import current_profile
from app.modules.customers.models.account import Notification
from app.modules.notifications.routes.notifications import EXAMPLE
from gold_harness import Adapter


def test_staff_inbox():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Notification.__table__.create(engine)
    app = create_app()
    actor = SimpleNamespace(id="one", role="admin")
    base = "/v1/admin/notifications"
    item = base + "/" + EXAMPLE["id"]
    with Session(engine) as db:
        for i, (recipient, audience) in enumerate([
            ("one", "admin"), ("one", "admin"), ("one", "admin"), ("two", "admin"), ("one", "customer")
        ], 1):
            db.add(Notification(id=EXAMPLE["id"][:-1] + str(i), recipient_id=recipient, audience=audience,
                kind="order", message=EXAMPLE["message"], event_key=f"key-{i}", resource_id=EXAMPLE["resource_id"],
                created_at=datetime(2026, 12, 30, 9, tzinfo=timezone.utc)))
        db.commit()
        app.dependency_overrides[current_profile] = lambda: actor
        app.dependency_overrides[get_db_session] = lambda: Adapter(db)
        with TestClient(app) as client:
            paths = app.openapi()["paths"]

            def example(route, method, status="200"):
                return paths[route][method]["responses"][status]["content"]["application/json"]["example"]

            page = client.get(base + "?page_size=1&unread_only=true").json()
            assert page["message"] == example(base, "get")["message"]
            assert page["data"]["total"] == 3
            assert page["data"]["items"][0]["id"] == EXAMPLE["id"]
            patch = base + "/{identifier}"
            body = {"is_read": True}
            assert client.patch(item, json={"is_read": False}).json() == example(patch, "patch", "422")
            for suffix in ("4", "5"):
                assert client.patch(item[:-1] + suffix, json=body).json() == example(patch, "patch", "404")
            assert client.patch(item, json=body).json() == example(patch, "patch")
            assert client.patch(item, json=body).json()["data"]["changed"] == 0
            assert client.get(base + "?unread_only=true").json()["data"]["total"] == 2
            all_path = base + "/read-all"
            assert client.post(all_path).json() == example(all_path, "post")
            assert client.post(all_path).json()["data"]["changed"] == 0
            assert client.get(base + "?unread_only=true").json()["data"]["total"] == 0
            customer = "/v1/account/notifications"
            owned = customer + "/" + EXAMPLE["id"][:-1] + "5"
            response = client.get(customer + "?unread_only=true")
            assert response.headers["cache-control"] == "private, no-store"
            assert response.json()["message"] == example(customer, "get")["message"] == "Notifications loaded."
            assert response.json()["data"]["account_id"] == actor.id
            assert response.json()["data"]["unread_count"] == response.json()["data"]["total"] == 1
            single = customer + "/{identifier}"
            assert client.patch(customer + "/" + EXAMPLE["id"], json=body).json() == example(single, "patch", "404")
            assert client.patch(owned, json={"is_read": False}).json() == example(single, "patch", "422")
            assert client.patch(owned, json=body).json() == example(single, "patch")
            assert client.get(customer).json()["data"]["unread_count"] == 0
            assert client.post(customer + "/read-all").json()["data"]["changed"] == 0
            actor.id = "two"
            assert client.get(base + "?unread_only=true").json()["data"]["total"] == 1
            actor.role = "customer"
            assert client.get(base).status_code == 403
            assert client.post(all_path).status_code == 403
            assert client.patch(item, json=body).status_code == 403
    engine.dispose()
