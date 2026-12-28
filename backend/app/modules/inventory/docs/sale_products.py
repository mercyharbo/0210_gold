from app.modules.catalog.docs.product_messages import PRODUCT_RESPONSE, product_success
from app.modules.inventory.docs.stock import RESPONSES as STOCK_RESPONSES

LOADED = "Sale products loaded."
DESCRIPTION = (
    "Read-only lookup for verified administrators using a session cookie or bearer token. "
    "Example: GET /v1/admin/inventory/sale-products?q=0210-PD&page=1&page_size=20. "
    "Only active products in active categories. All filters apply together before paging by product name "
    "(case-insensitive), then ID. A variant SKU match returns the whole product, including its active choices. "
    "An unpublished or unknown product_id returns an empty page. Unavailable choices remain visible for context. "
    "Use supplier_available for supplier products, whose numeric stock fields are zero and top-level "
    "available_stock is null. Owned selections use remaining pieces after live holds. "
    "Prices are website prices in NGN. Check the selection through POST /v1/cart/quote before entering the "
    "agreed external unit price. This lookup neither reserves pieces nor records a sale."
)
PRODUCT = {**PRODUCT_RESPONSE, "availability_mode": "owned_stock", "available_stock": 2,
           "supplier_available": False, "variants": [], "gold_options": []}
EXAMPLE = dict(items=[PRODUCT], total=1, page=1, page_size=20)
RESPONSES = {**STOCK_RESPONSES, **product_success(LOADED, data=EXAMPLE)}
