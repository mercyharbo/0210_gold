"""Read-only stock snapshot. All quantities are pieces, never grams."""
from decimal import Decimal
from typing import Literal

from pydantic import AwareDatetime, BaseModel, Field

from app.modules.catalog.schemas.catalog_options import ProductStatus
from app.modules.customers.schemas.account import Page
from app.modules.pricing.schemas.gold import Karat

Source = Literal["owned_stock", "supplier"]
Availability = Literal["in_stock", "low_stock", "out_of_stock", "supplier_available", "supplier_unavailable"]


class InventoryFilters(BaseModel):
    q: str = Field(default="", max_length=100, pattern=r"^[^\u0000]*$", description=(
        "Literal case-insensitive substring of the name, product SKU or active variant SKU. Outer spaces ignored."
    ))
    category: str | None = Field(
        default=None, min_length=1, max_length=180, pattern=r"^[^\u0000]*$", description="Exact category slug.",
    )
    availability_mode: Source | None = Field(default=None, description="Restrict to the current sourcing method.")
    availability: Availability | None = Field(default=None, description=(
        "Owned pieces after holds: in_stock above 5, low_stock 1–5, out_of_stock 0. "
        "Supplier states reflect the merchant's availability switch."
    ))
    page: int = Field(default=1, ge=1, le=10000000, description="One-based page after filtering.")
    page_size: int = Field(default=20, ge=1, le=100, description="Maximum parent products per page.")


class StockCounts(BaseModel):
    physical: int | None = Field(ge=0, description="Recorded owned pieces, including holds. Null for suppliers.")
    reserved: int | None = Field(ge=0, description="Unexpired owned checkout holds. Null for suppliers.")
    available: int | None = Field(ge=0, description="Remaining owned pieces after holds. Null for suppliers.")


class InventoryOption(StockCounts):
    id: str = Field(description="Gold option or variant UUID.")
    sku: str | None = Field(description="Variant SKU, null for gold options.")
    size: str | None
    color: str | None
    karat: Karat | None
    weight_grams: Decimal | None = Field(gt=0, description="Exact or minimum grams. Null for variants.")
    max_weight_grams: int | None = Field(gt=0, description="Inclusive maximum for a shared range, otherwise null.")


class InventoryCategory(BaseModel):
    name: str
    slug: str


class InventoryItem(StockCounts):
    id: str = Field(description="Product UUID.")
    name: str
    sku: str | None
    status: ProductStatus = Field(description="Publication status, independent of inventory.")
    category: InventoryCategory
    availability_mode: Source
    availability: Availability
    options: list[InventoryOption] = Field(description=(
        "Active gold options or variants already included in the product total. Empty for shared product stock."
    ))


class InventorySummary(BaseModel):
    physical: int = Field(ge=0, description="Recorded owned pieces across all matches.")
    reserved: int = Field(ge=0, description="Owned pieces held for payment across all matches.")
    available: int = Field(ge=0, description="Available owned pieces across all matches.")
    supplier_products: int = Field(ge=0, description="Supplier products, available or unavailable.")
    low_stock_products: int = Field(ge=0, description="Owned products with 1–5 available pieces.")
    out_of_stock_products: int = Field(ge=0, description="Owned products with no available pieces.")


class InventoryPage(Page[InventoryItem]):
    as_of: AwareDatetime = Field(description="UTC cutoff for every reservation in the snapshot.")
    summary: InventorySummary = Field(description="Filtered totals across all pages, including unpublished products.")
    categories: list[InventoryCategory] = Field(description="Category filter choices, independent of current filters.")
