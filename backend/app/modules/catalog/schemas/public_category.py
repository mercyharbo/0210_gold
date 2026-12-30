from pydantic import BaseModel, Field

from app.modules.catalog.schemas.catalog import CategoryData, Karat
from app.modules.catalog.schemas.catalog_options import ProductColor, ProductSize


class CollectionOptions(BaseModel):
    sizes: list[ProductSize] = Field(description="Distinct offered sizes, including numeric half sizes.")
    colors: list[ProductColor] = Field(description="Distinct offered colours.")
    gold_karats: list[Karat] = Field(description="Distinct offered gold purities, e.g. 18k.")


class PublicCategory(CategoryData):
    filter_options: CollectionOptions | None = Field(
        default=None, description="Only populated for the active category requested by filters_for. Includes sold-out options."
    )
    product_count: int = Field(
        ge=0, description="Published products including sold-out listings. Counts each product once, regardless of variants."
    )
