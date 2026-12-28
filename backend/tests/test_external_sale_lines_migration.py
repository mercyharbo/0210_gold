"""Run the additive inventory migration on an isolated pre-F15 sales ledger."""
from pathlib import Path
from runpy import run_path

import pytest
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy.orm import Session

from app.modules.inventory.models.ledger import ExternalSale, ExternalSaleLine

VERSIONS = Path(__file__).parents[1] / "alembic/versions"
MIGRATION = run_path(str(VERSIONS / "0026_external_sale_lines.py"))


@pytest.fixture
def database():
    engine = sa.create_engine("sqlite://")
    with engine.begin() as db, Operations.context(MigrationContext.configure(db)):
        db.exec_driver_sql("PRAGMA foreign_keys=ON")
        for table in ("catalog_products", "catalog_gold_options", "catalog_variants"):
            db.exec_driver_sql(f"CREATE TABLE {table} (id VARCHAR(36) PRIMARY KEY)")
        db.exec_driver_sql("INSERT INTO catalog_products VALUES ('first'), ('second')")
        db.exec_driver_sql("INSERT INTO catalog_gold_options VALUES ('gold')")
        db.exec_driver_sql("INSERT INTO catalog_variants VALUES ('variant')")
        run_path(str(VERSIONS / "0017_external_sales.py"))["upgrade"]()
        db.exec_driver_sql("ALTER TABLE inventory_external_sales ADD COLUMN variant_id VARCHAR(36)")
        db.exec_driver_sql("""
            INSERT INTO inventory_external_sales
                (id, reference, channel, product_id, snapshot, quantity, total, collected, status)
            VALUES ('old', 'OLD-1', 'offline', 'first', '{"unit_price":"125.55"}', 2, 251.10, 50.10, 'deposit')
        """)
        MIGRATION["upgrade"]()
        yield db
    engine.dispose()


def test_legacy_sale_preserved_and_empty_downgrade(database):
    with Session(database) as session:
        old = session.get(ExternalSale, "old")
        assert old.customer is None and old.lines == []
        assert old.balance_due == 201 and old.quantity == 2
        assert old.snapshot == {"unit_price": "125.55"}
    MIGRATION["downgrade"]()
    assert not sa.inspect(database).has_table("inventory_external_sale_lines")
    assert "customer" not in {column["name"] for column in sa.inspect(database).get_columns("inventory_external_sales")}
    assert database.exec_driver_sql("SELECT reference FROM inventory_external_sales").scalar_one() == "OLD-1"


def test_customer_alone_blocks_downgrade(database):
    database.exec_driver_sql("UPDATE inventory_external_sales SET customer = ?", ('{"name":"Example"}',))
    with pytest.raises(RuntimeError, match="Preserve external sale"):
        MIGRATION["downgrade"]()


def test_lines_order_foreign_keys_and_downgrade_guard(database):
    with Session(database) as session:
        first = ExternalSaleLine(position=0, product_id="first", gold_option_id="gold", quantity=1,
                                 snapshot={"unit_price": "100.00"})
        second = ExternalSaleLine(position=1, product_id="second", variant_id="variant", quantity=2,
                                  snapshot={"unit_price": "20.00"})
        session.add(ExternalSale(id="new", reference="NEW-1", channel="whatsapp", customer=None,
                                 product_id=first.product_id, gold_option_id=first.gold_option_id,
                                 quantity=first.quantity, snapshot=first.snapshot, total=140, collected=140,
                                 status="completed", lines=[second, first]))
        session.commit()
        session.expunge_all()
        sale = session.get(ExternalSale, "new")
        assert [line.product_id for line in sale.lines] == ["first", "second"]
        assert sale.lines[1].snapshot == {"unit_price": "20.00"}
    assert database.exec_driver_sql("SELECT count(*) FROM inventory_external_sales WHERE customer IS NOT NULL").scalar() == 0
    with pytest.raises(sa.exc.IntegrityError):
        database.exec_driver_sql("DELETE FROM catalog_products WHERE id = 'second'")
    with pytest.raises(RuntimeError, match="Preserve external sale"):
        MIGRATION["downgrade"]()


@pytest.mark.parametrize("invalid", [
    {"position": -1}, {"position": 0}, {"quantity": 0}, {"gold_option_id": "gold", "variant_id": "variant"},
    {"gold_option_id": "missing"}, {"variant_id": "missing"}, {"sale_id": "missing"},
])
def test_line_bounds_and_references(database, invalid):
    insert = ExternalSaleLine.__table__.insert()
    values = dict(sale_id="old", position=1, product_id="first", quantity=1, snapshot={"unit_price": "125.55"})
    database.execute(insert, {**values, "position": 0})
    with pytest.raises(sa.exc.IntegrityError):
        database.execute(insert, {**values, **invalid})
