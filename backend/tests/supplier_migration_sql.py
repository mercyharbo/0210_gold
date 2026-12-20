"""Export actual migrations and production queries for isolated PostgreSQL WASM checks."""
import json
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import dialect
from catalog_migration_sql import VERSIONS, capture
from app.modules.catalog.models.catalog import Product
from app.modules.catalog.services.catalog_filters import available_stock_expression, display_price_expression

files = sorted(VERSIONS.glob("*.py"))
baseline = [file for file in files if file.name[:4] <= "0013" and not file.name.startswith("0007")]
current = [file for file in files if file.name.startswith("0014")]
queries = {}
for key, expression in (("price", display_price_expression()), ("availability", available_stock_expression())):
    queries[key] = str(select(expression).where(Product.id == "p1").compile(
        dialect=dialect(), compile_kwargs={"literal_binds": True}))
refunds = [file for file in files if file.name.startswith("0015")]
procurement = [file for file in files if file.name.startswith("0016")]
external = [file for file in files if file.name.startswith("0017")]
variants = [file for file in files if file.name.startswith("0019")]
auth = [file for file in files if file.name.startswith("0018")]
print(json.dumps({"baseline": capture(baseline), "upgrade": capture(current),
                  "variants": capture(auth + variants), "variant_down": capture(variants + auth, "downgrade"),
                  "external": capture(external), "external_down": capture(external, "downgrade"),
                  "procurement": capture(procurement), "procurement_down": capture(procurement, "downgrade"),
                  "refunds": capture(refunds), "refund_down": capture(refunds, "downgrade"),
                  "downgrade": capture(current, "downgrade"), **queries}))
