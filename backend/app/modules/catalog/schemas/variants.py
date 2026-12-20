from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.modules.catalog.schemas.catalog_options import ProductColor, ProductSize


class VariantFields(BaseModel):
    model_config = ConfigDict(extra="forbid")
    size: ProductSize | None = None
    color: ProductColor | None = None
    price: Decimal = Field(gt=0, max_digits=14, decimal_places=0, description="Whole NGN per piece.")
    stock: int = Field(ge=0, le=2147483647, strict=True, description="Physical pieces for this selection.")
    image_ids: list[UUID] = Field(default_factory=list, max_length=8,
        description="Ordered subset of the product gallery. Empty inherits all product images.")

    @model_validator(mode="after")
    def dimensions(self):
        if not (self.size or self.color):
            raise ValueError("Each variant requires a size or colour.")
        if len(self.image_ids) != len(set(self.image_ids)):
            raise ValueError("Variant images must be unique.")
        return self


class VariantBody(VariantFields):
    id: UUID | None = Field(None, description="Retain the current ID on edits. Omit for new combinations.")


class VariantData(VariantFields):
    model_config = ConfigDict(extra="forbid", json_schema_extra={"examples": [{
        "id": "00000000-0000-4000-8000-000000000002", "sku": "0210-PD-0001-01",
        "size": "s", "color": "gold", "price": "120000", "stock": 1, "available_stock": 1,
        "available": True, "image_ids": ["00000000-0000-4000-8000-000000000001"]}]})
    id: UUID
    sku: str
    available_stock: int = Field(ge=0, description="Owned pieces after live reservations. Zero for supplier stock.")
    available: bool = Field(description="Supplier availability or unreserved owned stock.")


def derive_variants(body):
    rows = body.variants
    if body.is_gold_karat_priced or body.uses_gold_options or body.gold_karats or body.gold_options:
        raise ValueError("Select either configured price variants or gold pricing.")
    if len({(row.size, row.color) for row in rows}) != len(rows):
        raise ValueError("Each size and colour combination must be unique.")
    if len({(bool(row.size), bool(row.color)) for row in rows}) != 1:
        raise ValueError("Use the same dimensions for all variants.")
    gallery = {str(image.media_id) for image in body.images}
    if any(str(key) not in gallery for row in rows for key in row.image_ids):
        raise ValueError("Choose variant images from this product's gallery.")
    body.sizes = list(dict.fromkeys(row.size for row in rows if row.size))
    body.colors = list(dict.fromkeys(row.color for row in rows if row.color))
    body.stock = sum(row.stock for row in rows)
    if body.stock > 2147483647:
        raise ValueError("Combined variant stock exceeds the supported count.")
    body.price = min(row.price for row in rows)
    body.pricing_type = "starting_from" if len({row.price for row in rows}) > 1 else "fixed"
