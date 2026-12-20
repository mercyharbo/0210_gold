import runpy
from pathlib import Path
from uuid import uuid4

from alembic.migration import MigrationContext
from alembic.operations import Operations
import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError


def test_migration_and_downgrade_guard(commerce_database):
    h = commerce_database
    migration = runpy.run_path(str(Path(__file__).parents[1] / "alembic/versions/0021_order_email.py"))

    def apply(connection):
        schema = "mail_test_" + uuid4().hex
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
        connection.execute(text(f'SET LOCAL search_path TO "{schema}"'))
        connection.execute(text("CREATE TABLE commerce_orders (id varchar(36) PRIMARY KEY)"))
        connection.execute(text("INSERT INTO commerce_orders VALUES ('test')"))
        with Operations.context(MigrationContext.configure(connection)):
            migration["upgrade"]()
            migration["downgrade"]()
            assert connection.scalar(text("SELECT to_regclass('order_email_outbox')")) is None
            migration["upgrade"]()
            connection.execute(text("""INSERT INTO order_email_outbox
                (id, order_id, event, state, created_at, due_at, history)
                VALUES ('test', 'test', 'paid', 'queued', now(), now(), '[]')"""))
            with pytest.raises(DBAPIError, match="Preserve order email records"):
                migration["downgrade"]()

    async def scenario():
        async with h.root_engine.connect() as connection:
            await connection.run_sync(apply)
            await connection.rollback()

    h.run(scenario())
