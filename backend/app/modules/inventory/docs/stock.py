from copy import deepcopy

from app.modules.inventory.docs.ledger import ID, PRODUCT, responses
from app.schemas.envelope import ApiFailure

LOADED = "Inventory loaded."
DESCRIPTION = (
    "Read-only snapshot for verified administrators using a session cookie or bearer token. "
    "Example: GET /v1/admin/inventory/stock?category=bracelets&page_size=20. "
    "Combines all filters before pagination, sorts by case-insensitive name then ID, and includes drafts and "
    "archived products. SKU matches return the complete product with its active selections. "
    "Physical counts include active web holds but already exclude owned pieces committed to recorded sales, "
    "including deposits. Shared gram ranges count once. Supplier availability is merchant-maintained, "
    "independent of physical stock and checkout eligibility. No price or customer information is returned."
)
CATEGORY = dict(name="Bracelets", slug="bracelets")
COUNTS = dict(physical=8, reserved=2, available=6)
EXAMPLE = dict(
    page=1, page_size=20, total=2, as_of="2026-12-27T12:00:00Z", categories=[CATEGORY],
    summary=dict(**COUNTS, supplier_products=1, low_stock_products=0, out_of_stock_products=0),
    items=[dict(
        id=PRODUCT, name="Beaded bracelet", sku="0210-BR-0001", category=CATEGORY, status="active",
        availability_mode="owned_stock", availability="in_stock", **COUNTS,
        options=[dict(id=ID, sku=None, size=None, color=None, karat="18k",
                      weight_grams="1.000", max_weight_grams=10, **COUNTS)],
    ), dict(
        id="00000000-0000-4000-8000-000000000003", name="Chain bracelet", sku="0210-BR-0002",
        category=CATEGORY, status="active", availability_mode="supplier", availability="supplier_available",
        physical=None, reserved=None, available=None, options=[],
    )],
)
RESPONSES = responses(LOADED, EXAMPLE)
for status, code, message in [
    (401, "UNAUTHENTICATED", "Sign in to continue."),
    (403, "FORBIDDEN", "You do not have permission to do this."),
    (409, "PROFILE_NOT_INITIALIZED", "Initialize your profile to continue."),
    (422, "VALIDATION_ERROR", "The request contains invalid fields."),
    (503, "DATABASE_UNAVAILABLE", "This service is temporarily unavailable. Please try again."),
]:
    RESPONSES[status] = {"model": ApiFailure, "description": message, "content": {"application/json": {"example": {
        "success": False, "status": status, "error": {"code": code, "message": message},
    }}}}
RESPONSES[422]["content"]["application/json"]["example"]["error"]["fieldErrors"] = {
    "query.page": ["Input should be greater than or equal to 1"],
}


def add_inventory_example(schema, prefix):
    # FastAPI drops nulls from examples, but these fields are required and nullable.
    operation = schema["paths"][f"{prefix}/admin/inventory/stock"]["get"]
    operation["responses"]["200"]["content"]["application/json"]["example"] = deepcopy(
        RESPONSES[200]["content"]["application/json"]["example"]
    )
