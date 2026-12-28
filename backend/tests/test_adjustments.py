from pathlib import Path
from types import SimpleNamespace
from runpy import run_path
from unittest.mock import AsyncMock

import httpx
import pytest
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
from pydantic import ValidationError

from app.core.errors import AppError
from app.db.session import get_db_session
from app.main import create_app
from app.modules.catalog.models.variant import Variant
from app.modules.catalog.services.stock_edits import preserve_stock
from app.modules.identity.models.profile import Profile
from app.modules.identity.services.identity import admin_permissions, current_profile
from app.modules.inventory.schemas.ledger import Adjustment
from app.modules.inventory.services import ledger
from gold_harness import FIRST, PRODUCT, SECOND, fixture


def test_upgrade_preserves_existing_reasons():
    migration = run_path(str(Path(__file__).parents[1] / "alembic/versions/0027_adjustment_reasons.py"))
    with sa.create_engine("sqlite://").begin() as db, Operations.context(MigrationContext.configure(db)):
        db.exec_driver_sql("CREATE TABLE inventory_movements (reason VARCHAR(500))")
        db.exec_driver_sql("INSERT INTO inventory_movements VALUES ('old note')")
        migration["upgrade"]()
        assert db.exec_driver_sql("SELECT reason, reason_code FROM inventory_movements").one() == ("old note", None)
        migration["downgrade"]()
        assert db.exec_driver_sql("SELECT * FROM inventory_movements").one() == ("old note",)


DATA = dict(product_id=PRODUCT, gold_option_id=FIRST, kind="receipt", change=2, expected_stock=4,
            expected_option_stock=3, reason_code="purchased")


@pytest.mark.parametrize("changes", [
    dict(change=0), dict(change=-1), dict(reason_code="missing"), dict(reason_code="other", reason="   "),
    dict(kind="correction", reason_code="damaged"), dict(kind="correction", reason_code="recovered", change=-1),
    dict(expected_option_stock=None), dict(variant_id=FIRST), dict(change=1.1), dict(expected_stock=-1),
])
def test_invalid_adjustment(changes):
    with pytest.raises(ValidationError):
        Adjustment(**(DATA | changes))


async def test_variant_transfer_blocked_and_adjustment_updates_revision(monkeypatch):
    engine, db, session, product = fixture()
    monkeypatch.setattr(ledger, "advisory", AsyncMock())
    product.uses_gold_options = False
    product.variant_revision = 1
    for identifier, size, count in ((FIRST, "s", 3), (SECOND, "m", 1)):
        db.add(Variant(id=identifier, product_id=PRODUCT, sku=size, size=size, color="", price=100,
                       stock=count, is_active=True, image_ids=[]))
    db.commit()
    body = SimpleNamespace(expected_stock=None, stock=4, gold_options=[], variants=[
        SimpleNamespace(id=FIRST, stock=2), SimpleNamespace(id=SECOND, stock=2)])
    with pytest.raises(AppError, match="Keep stocked options"):
        await preserve_stock(session, product, body, 0)
    body.variants[0].stock, body.variants[1].stock = 3, 1
    await preserve_stock(session, product, body, 0)
    adjustment = Adjustment(**(DATA | dict(gold_option_id=None, variant_id=FIRST)))
    await ledger.write(session, adjustment, "variant-01", "staff")
    assert product.stock == 6 and db.get(Variant, FIRST).stock == 5 and product.variant_revision == 2
    db.close()
    engine.dispose()


async def test_adjustment_contract_and_retries(monkeypatch):
    engine, db, session, product = fixture()
    monkeypatch.setattr(ledger, "advisory", AsyncMock())
    app = create_app()
    app.dependency_overrides[get_db_session] = lambda: session
    app.dependency_overrides[current_profile] = lambda: Profile(id="staff", role="admin")
    app.dependency_overrides[admin_permissions] = lambda: frozenset({"inventory.adjust"})
    path = "/v1/admin/inventory/adjustments"
    headers = {"Idempotency-Key": "adjust-test-01"}
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        for field in ("expected_stock", "reason_code"):
            response = await client.post(path, json={k: v for k, v in DATA.items() if k != field}, headers=headers)
            assert response.status_code == 422
        stale = await client.post(path, json=DATA | {"expected_option_stock": 2}, headers=headers)
        assert stale.status_code == 409 and stale.json()["error"]["code"] == "STOCK_CHANGED"
        for _ in range(2):
            response = await client.post(path, json=DATA, headers=headers)
            assert response.status_code == 200
            assert response.json()["message"] == "Stock adjustment recorded."
            row = response.json()["data"]
            assert row["actor_id"] == "staff" and row["reason_code"] == "purchased"
            assert row["reason"] == "Additional stock purchased" and row["stock_after"] == 6
        conflict = await client.post(path, json=DATA | {"change": 5}, headers=headers)
        assert conflict.json()["error"]["code"] == "IDEMPOTENCY_CONFLICT"
        stale = await client.post(path, json=DATA, headers={"Idempotency-Key": "adjust-test-02"})
        assert stale.status_code == 409 and product.stock == 6
    product.availability_mode = "supplier"
    db.commit()
    with pytest.raises(AppError, match="owned-stock"):
        await ledger.write(session, Adjustment(**(DATA | dict(expected_stock=6, expected_option_stock=5))),
                           "adjust-test-03", "staff")
    db.close()
    engine.dispose()
