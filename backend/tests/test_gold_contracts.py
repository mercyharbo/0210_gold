from app.core.permissions import ALL_PERMISSIONS
from app.modules.identity.services.identity import admin_permissions
from io import StringIO
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock
import importlib.util
import pytest
from fastapi.testclient import TestClient
from alembic.migration import MigrationContext
from alembic.operations import Operations
from app.main import create_app
from app.db.session import get_db_session
from app.modules.identity.services.identity import current_profile
from app.modules.catalog.services import catalog_publication
from app.modules.catalog.services import catalog
from app.modules.catalog.schemas.catalog import ProductBody, ProductData
from app.core.errors import AppError
from gold_harness import fixture, PRODUCT, CATEGORY, FIRST, SECOND


def test_rates_are_private_and_old_public_path_is_retired():
    app = create_app()
    session = SimpleNamespace(scalars=AsyncMock(return_value=SimpleNamespace(all=lambda: [])))

    async def database():
        yield session

    app.dependency_overrides[get_db_session] = database
    with TestClient(app) as client:
        assert client.get("/v1/catalog/gold-rates").status_code == 404
        assert client.get("/v1/admin/gold-rates").status_code == 401

        async def profile():
            return SimpleNamespace(id="fixture", role="admin")

        app.dependency_overrides[current_profile] = profile
        app.dependency_overrides[admin_permissions] = lambda: ALL_PERMISSIONS  # holds every permission
        result = client.get("/v1/admin/gold-rates")
        assert result.status_code == 200 and result.json()["message"] == "Gold rates loaded."
        app.dependency_overrides.pop(current_profile)
        client.cookies.set("fmluxe_session", "opaque-fixture")
        assert client.put("/v1/admin/gold-rates", json={"rates": {"18k": "140000"}}).status_code == 403
    schema = app.openapi()
    assert "/v1/catalog/gold-rates" not in schema["paths"]
    assert schema["paths"]["/v1/admin/gold-rates"]["get"]["security"]
    body = schema["components"]["schemas"]["GoldOptionBody"]
    assert body["properties"]["stock"]["maximum"] == 2147483647
    assert "gold_option_id" in schema["components"]["schemas"]["CartLine"]["properties"]


@pytest.mark.asyncio
async def test_saving_options_preserves_ids_and_derives_aggregate_stock(monkeypatch):
    engine, db, session, product = fixture()
    monkeypatch.setattr(catalog_publication, "advisory", AsyncMock())
    monkeypatch.setattr(catalog, "images", AsyncMock(return_value=[]))
    original = product.id
    body = ProductBody(name=product.name, slug=product.slug, category_id=CATEGORY, description="Saved",
        is_gold_karat_priced=True, uses_gold_options=True, status="draft", gold_options=[
            {"id": FIRST, "karat": "18k", "weight_grams": "2", "stock": 3, "expected_stock": 3},
            {"id": SECOND, "karat": "22k", "weight_grams": "3.5", "stock": 1, "expected_stock": 1},
            {"karat": "18k", "weight_grams": "4.125", "stock": 0}])
    swapped = body.model_copy(deep=True)
    swapped.gold_options[0].stock, swapped.gold_options[1].stock = 2, 2
    with pytest.raises(AppError, match="Keep stocked options"):
        await catalog.save(session, "products", swapped, PRODUCT)
    result = await catalog.save(session, "products", body, PRODUCT)
    assert result.id == original and result.stock == 4
    assert result.gold_options[0].id == FIRST
    assert len(result.gold_options) == 3 and result.gold_options[1].id != FIRST
    assert result.display_price.amount == 280000
    assert result.making_charge == 0
    # Body accepts historical products, but creating new legacy gold is explicitly rejected.
    legacy = ProductBody(name="Legacy", slug="legacy", category_id=CATEGORY, description="Legacy",
        is_gold_karat_priced=True, gold_weight_grams="2", gold_karats=["18k"])
    with pytest.raises(AppError, match="New gold products"):
        await catalog.save(session, "products", legacy)
    db.close()
    engine.dispose()


def test_migration_is_additive_and_does_not_allocate_legacy_stock():
    path = Path(__file__).parents[1] / "alembic/versions/0009_gold_options.py"
    specification = importlib.util.spec_from_file_location("gold_migration", path)
    module = importlib.util.module_from_spec(specification)
    specification.loader.exec_module(module)
    sql = StringIO()
    context = MigrationContext.configure(dialect_name="postgresql", opts={"as_sql": True, "output_buffer": sql})
    with Operations.context(context):
        module.upgrade()
    text = sql.getvalue()
    assert "DEFAULT false" in text and "CREATE TABLE catalog_gold_options" in text
    assert "WHERE gold_option_id IS NULL" in text and "WHERE gold_option_id IS NOT NULL" in text
    assert "INSERT INTO" not in text and "UPDATE catalog_products" not in text
