import importlib.util
from pathlib import Path

import pytest
import sqlalchemy as sa

from app.core.config import Settings
from app.main import create_app
from app.modules.catalog.schemas.catalog_settings import SettingsBody


@pytest.fixture
def brand_migration(monkeypatch):
    filename = Path(__file__).resolve().parents[1] / "alembic/versions/0007_store_brand.py"
    spec = importlib.util.spec_from_file_location("store_brand_migration", filename)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    engine = sa.create_engine("sqlite://")
    metadata = sa.MetaData()
    table = sa.Table(
        "catalog_settings", metadata,
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("values", sa.JSON),
        sa.Column("updated_at", sa.DateTime),
    )
    metadata.create_all(engine)

    with engine.begin() as connection:
        monkeypatch.setattr(migration.op, "get_bind", lambda: connection)
        yield migration, connection, table

    engine.dispose()


def test_migration_renames_only_default_and_preserves_nested_settings(brand_migration):
    migration, connection, table = brand_migration
    original = {"store_name": "FM LUXE", "local_shipping_fee": "5000.00", "other": {"keep": True}}
    connection.execute(table.insert(), [
        {"id": 1, "values": original},
        {"id": 2, "values": {"store_name": "FM LUXE", "untouched": True}},
    ])
    migration.upgrade()
    migration.upgrade()
    rows = connection.execute(sa.select(table).order_by(table.c.id)).mappings().all()

    assert rows[0]["values"] == {**original, "store_name": "0210 Gold"}
    assert rows[1]["values"] == {"store_name": "FM LUXE", "untouched": True}
    assert rows[1]["updated_at"] is None


@pytest.mark.parametrize("values", [{"store_name": "Custom name"}, {}, None])
def test_migration_preserves_custom_missing_and_null_names(brand_migration, values):
    migration, connection, table = brand_migration
    connection.execute(table.insert().values(id=1, values=values))
    migration.upgrade()
    assert connection.execute(sa.select(table.c["values"])).scalar_one() == values


def test_new_default_settings_and_openapi_use_new_brand(monkeypatch):
    monkeypatch.delenv("APP_NAME", raising=False)
    assert Settings(_env_file=None).app_name == "0210 Gold API"
    assert SettingsBody().store_name == "0210 Gold"
    monkeypatch.setattr("app.main.get_settings", lambda: Settings(_env_file=None))
    schema = create_app().openapi()
    assert schema["info"]["title"] == "0210 Gold API"
    for name in ("SettingsBody-Input", "SettingsBody-Output"):
        assert schema["components"]["schemas"][name]["properties"]["store_name"]["default"] == "0210 Gold"
