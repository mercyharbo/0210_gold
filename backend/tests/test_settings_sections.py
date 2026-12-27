from decimal import Decimal
from pathlib import Path
from runpy import run_path
from unittest.mock import AsyncMock

import pytest
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError

from app.db.session import get_db_session
from app.main import create_app
from app.modules.catalog.docs.store_settings import DELIVERY, GENERAL, PREVIEW
from app.modules.catalog.models.catalog import StoreSettings
from app.modules.catalog.schemas.settings_edit import DeliveryEdit, GeneralEdit
from app.modules.catalog.services import store_settings
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from gold_harness import fixture

PATH = "/v1/admin/settings"
PUBLIC = "/v1/catalog/settings"
SAMPLE = PATH + "/delivery-preview"


@pytest.fixture
def api(monkeypatch):
    engine, db, session, _ = fixture()
    app = create_app()
    grants = {"settings.update", "settings.view"}
    app.dependency_overrides[get_db_session] = lambda: session
    app.dependency_overrides[current_profile] = lambda: Profile(id="alice", role="admin", name="Example operator")
    app.dependency_overrides[admin_permissions] = lambda: frozenset(grants)
    monkeypatch.setattr(store_settings, "advisory", AsyncMock())
    yield AsyncClient(transport=ASGITransport(app=app), base_url="http://test",
                      headers={"Authorization": "Bearer fixture"}), db, grants, app
    db.close()
    engine.dispose()


@pytest.mark.asyncio
async def test_independent_saves_conflicts_and_private_edits(api):
    client, db, _, app = api
    db.add(StoreSettings(id=1, values={"usd_rate": "1500", "uk_shipping_rate_per_kg": "100",
                                      "local_shipping_fee": "120", "internal": "private"}))
    db.commit()
    async with client:
        initial = await client.get(PATH)
        assert initial.json()["data"]["delivery_mode"] == "flat"
        assert initial.json()["data"]["general_edit"] is None
        assert initial.json()["data"]["delivery_edit"] is None
        assert "no-store" in initial.headers["cache-control"]
        patch = app.openapi()["paths"][PATH]["patch"]
        examples = patch["requestBody"]["content"]["application/json"]["examples"]
        invalid = dict(examples["business"]["value"])
        invalid.pop("store_name")
        rejected = await client.patch(PATH, json=invalid)
        assert rejected.json() == patch["responses"]["422"]["content"]["application/json"]["example"]
        first = await client.patch(PATH, json=examples["business"]["value"])
        assert first.status_code == 200 and first.json()["message"] == "Settings saved."
        stamp = first.json()["data"]["general_edit"]
        assert stamp["actor_id"] == "alice" and stamp["updated_at"]
        second = await client.patch(PATH, json=examples["delivery"]["value"])
        assert second.status_code == 200 and second.json()["data"]["general_edit"] == stamp
        stale = await client.patch(PATH, json={**GENERAL, "store_name": "Stale"})
        assert stale.status_code == 409 and stale.json()["error"]["code"] == "SETTINGS_CHANGED"
        assert (await client.put(PATH, json={})).status_code == 409
        changed = await client.patch(PATH, json={**GENERAL, "expected_revision": stamp["revision"],
                                                 "whatsapp_number": "+234 800 000 0000"})
        assert changed.json()["data"]["general_edit"]["revision"] != stamp["revision"]
        public = (await client.get(PUBLIC)).json()["data"]
        assert public["whatsapp_number"] == "+234 800 000 0000" and public["local_shipping_fee"] == "2500.00"
        assert public["usd_rate"] == "1500" and public["uk_shipping_rate_per_kg"] == "100"
        assert not {"internal", "general_edit", "section_edits", "delivery_edit"}.intersection(public)
        assert db.get(StoreSettings, 1).values["internal"] == "private"


@pytest.mark.asyncio
async def test_permissions_validation_and_legacy_creation(api):
    client, db, grants, app = api
    async with client:
        grants.remove("settings.update")
        assert (await client.patch(PATH, json=GENERAL)).status_code == 403
        assert (await client.put(PATH, json={})).status_code == 403
        assert (await client.get(PATH)).status_code == 200
        grants.clear()
        assert (await client.get(PATH)).status_code == 403
        assert (await client.post(SAMPLE, json=PREVIEW)).status_code == 403
        assert (await client.get(PUBLIC)).status_code == 200
        grants.update({"settings.update", "settings.view"})
        assert (await client.patch(PATH, json={**GENERAL, "gbp_rate": 5})).status_code == 422
        assert (await client.patch(PATH, json={**DELIVERY, "delivery_min_days": 4})).status_code == 422
        assert (await client.patch(PATH, json={**DELIVERY, "delivery_mode": "included"})).status_code == 422
        assert not db.get(StoreSettings, 1)
        legacy = await client.put(PATH, json={"local_shipping_fee": "5000.50"})
        assert legacy.status_code == 200
        snapshot = (await client.get(PATH)).json()["data"]
        assert snapshot["delivery_mode"] == "flat"
        revisions = {key + "_revision": snapshot[key + "_edit"]["revision"] for key in ("general", "delivery")}
        assert (await client.put(PATH, params=revisions, json={"store_name": "Example"})).status_code == 200
        assert (await client.put(PATH, params=revisions, json={"store_name": "Older"})).status_code == 409
        app.dependency_overrides.pop(current_profile)
        client.headers.clear()
        assert (await client.get(PATH)).status_code == 401
        client.cookies.set("fmluxe_session", "fixture")
        assert (await client.patch(PATH, json=GENERAL)).status_code == 403


@pytest.mark.asyncio
async def test_preview_and_checkout_agree_without_writes(api):
    client, db, _, app = api
    async with client:
        response = await client.post(SAMPLE, json=PREVIEW)
        assert response.json() == app.openapi()["paths"][SAMPLE]["post"]["responses"]["200"]["content"]["application/json"]["example"]
        assert not db.get(StoreSettings, 1)
        await client.patch(PATH, json=DELIVERY)
        saved = store_settings.public_settings(db.get(StoreSettings, 1))
        for subtotal, expected in (("99999.99", 2500), ("100000", 0), ("100001", 0)):
            data = (await client.post(SAMPLE, json={**PREVIEW, "subtotal": subtotal})).json()["data"]
            assert Decimal(data["delivery"]) == store_settings.delivery_fee(saved, Decimal(subtotal)) == expected
            assert Decimal(data["total"]) == Decimal(subtotal) + expected
        for mode, fee in (("flat", 123), ("included", 0)):
            body = dict(PREVIEW, delivery_mode=mode, local_shipping_fee=fee, free_shipping_threshold=0)
            assert Decimal((await client.post(SAMPLE, json=body)).json()["data"]["delivery"]) == fee
        assert (await client.post(SAMPLE, json=dict(PREVIEW, subtotal=0))).status_code == 422


def test_invalid_contacts_and_schedule():
    for phone in ("bad", "+123", "+1234567890123456"):
        with pytest.raises(ValidationError):
            GeneralEdit(**dict(GENERAL, support_phone=phone))
    with pytest.raises(ValidationError):
        DeliveryEdit(**dict(DELIVERY, delivery_day_type="calendar", delivery_min_days=7, delivery_max_days=3))
    DeliveryEdit(**dict(DELIVERY, delivery_day_type="calendar", delivery_min_days=3, delivery_max_days=7))


def test_settings_migration_preserves_existing_values():
    migration = run_path(str(Path(__file__).parents[1] / "alembic/versions/0025_settings_edits.py"))
    engine = sa.create_engine("sqlite://")
    with engine.begin() as db:
        db.exec_driver_sql('CREATE TABLE catalog_settings (id INTEGER PRIMARY KEY, "values" JSON)')
        db.exec_driver_sql('INSERT INTO catalog_settings VALUES (1, ?)', ('{"local_shipping_fee":"5000.50"}',))
        with Operations.context(MigrationContext.configure(db)):
            migration["upgrade"]()
            row = db.exec_driver_sql('SELECT "values", section_edits FROM catalog_settings').one()
            assert tuple(row) == ('{"local_shipping_fee":"5000.50"}', None)
            db.exec_driver_sql("UPDATE catalog_settings SET section_edits='{}'")
            with pytest.raises(RuntimeError):
                migration["downgrade"]()
    engine.dispose()
