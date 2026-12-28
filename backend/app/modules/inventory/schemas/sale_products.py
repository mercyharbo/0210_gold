"""Product choices available to staff recording an external sale."""
from uuid import UUID

from pydantic import BaseModel, Field

from app.modules.catalog.schemas.catalog import ProductData, ProductPage


class SaleProductFilters(BaseModel):
    q: str = Field(default="", max_length=100, pattern=r"^[^\u0000]*$", description=(
        "Literal case-insensitive substring of the product name, SKU or active variant SKU. Outer spaces ignored."
    ))
    product_id: UUID | None = Field(default=None, description="Exact product UUID to preselect from inventory.")
    page: int = Field(default=1, ge=1, le=10000000, description="One-based page after filtering.")
    page_size: int = Field(default=20, ge=1, le=100, description="Maximum parent products returned per page.")


class SaleProduct(ProductData):
    available_stock: int | None = Field(ge=0, description=(
        "Owned pieces remaining after live holds. Gold options or variants share this total. "
        "Null for supplier products, whose availability is given by supplier_available."
    ))


class SaleProductPage(ProductPage):
    items: list[SaleProduct] = Field(description="Published products with active selections and public pricing.")
