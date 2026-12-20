"""Export real operations for the local PostgreSQL pricing migration check."""
import json

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import dialect

from catalog_migration_sql import VERSIONS, capture
from app.modules.catalog.models.catalog import Product
from app.modules.catalog.services.catalog_filters import display_price_expression

files = sorted(VERSIONS.glob("*.py"))
baseline = [file for file in files if file.name[:4] <= "0012" and not file.name.startswith("0007")]
current = [file for file in files if file.name.startswith("0013")]
query = select(display_price_expression()).where(Product.id == "p1")
print(json.dumps({"baseline": capture(baseline), "upgrade": capture(current),
                  "downgrade": capture(current, "downgrade"),
                  "query_schema": capture([file for file in files if file.name[:4] > "0013"]),
                  "price_query": str(query.compile(dialect=dialect(), compile_kwargs={"literal_binds": True}))}))
