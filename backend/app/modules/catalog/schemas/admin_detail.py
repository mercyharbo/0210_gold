"""Extra read-only fields restricted to the administrator product detail response."""
from typing import Literal

from pydantic import BaseModel, Field

from app.modules.catalog.schemas.catalog import ImageData, PriceData, ProductData
from app.modules.catalog.schemas.catalog_options import ProductStatus


class RelatedProductSummary(BaseModel):
    id: str
    name: str
    sku: str | None
    status: ProductStatus
    image: ImageData | None = Field(description="Primary gallery image or null for an empty gallery.")
    pricing_type: Literal["fixed", "starting_from", "price_on_request"]
    display_price: PriceData


class AdminProductDetail(ProductData):
    available_stock: int | None = Field(
        ge=0, description="Owned pieces remaining after live holds. Null for supplier-backed products."
    )
    storefront_visible: bool = Field(description="Product and category are active. Does not imply purchasability.")
    related_products: list[RelatedProductSummary] = Field(
        max_length=12, description="Curated products in saved order, including unpublished records. No automatic suggestions."
    )
