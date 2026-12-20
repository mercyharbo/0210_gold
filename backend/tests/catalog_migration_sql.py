"""Export actual Alembic operations for the local PostgreSQL WASM smoke test."""
import importlib.util
import asyncio
from io import StringIO
import json
from pathlib import Path
from types import SimpleNamespace

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import String, bindparam, text
from sqlalchemy.dialects.postgresql import ARRAY, dialect
from app.modules.catalog.services.sku import allocate_sku

VERSIONS = Path(__file__).resolve().parents[1] / "alembic" / "versions"


def load(filename):
    specification = importlib.util.spec_from_file_location(filename.stem, filename)
    module = importlib.util.module_from_spec(specification)
    specification.loader.exec_module(module)
    return module


def capture(files, method="upgrade"):
    buffer = StringIO()
    operations = Operations(MigrationContext.configure(dialect_name="postgresql", opts={
        "as_sql": True, "literal_binds": True, "output_buffer": buffer,
    }))

    class Bind:
        def execute(self, statement, parameters=None):
            if parameters:
                statement = statement.params(**parameters)
            buffer.write(str(statement.compile(dialect=dialect(), compile_kwargs={"literal_binds": True})))
            buffer.write(";\n")
            return SimpleNamespace(scalar=lambda: False)

    class Proxy:
        def get_bind(self):
            return Bind()

        def execute(self, statement):
            # Supply literal rendering types for driver-adapted array parameters
            # in the existing permissions migration; production SQL stays untouched.
            if isinstance(statement, str):
                statement = text(statement)
            for name, value in statement.compile().params.items():
                if isinstance(value, list) and all(isinstance(item, str) for item in value):
                    statement = statement.bindparams(bindparam(name, value=value, type_=ARRAY(String())))
            return Bind().execute(statement)

        def __getattr__(self, name):
            return getattr(operations, name)

    for filename in files:
        migration = load(filename)
        migration.op = Proxy()
        getattr(migration, method)()
    return buffer.getvalue()


if __name__ == "__main__":
    files = sorted(VERSIONS.glob("*.py"))
    # 0007 only updates the store name; it has no DDL and reads runtime data.
    baseline = [file for file in files if file.name[:4] <= "0011" and not file.name.startswith("0007")]
    current = [file for file in files if file.name.startswith("0012")]
    statements = []

    class Session:
        async def scalar(self, statement):
            statements.append(str(statement.compile(dialect=dialect(), compile_kwargs={"literal_binds": True})))
            return 1

    asyncio.run(allocate_sku(Session(), "BR"))
    print(json.dumps({"baseline": capture(baseline), "upgrade": capture(current),
                      "downgrade": capture(current, "downgrade"), "allocation": statements[0]}))
