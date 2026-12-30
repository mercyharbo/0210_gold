from pydantic import Field

from app.modules.catalog.schemas.catalog import CategoryData


class PublicCategory(CategoryData):
    product_count: int = Field(
        ge=0, description="Published products including sold-out listings. Counts each product once, regardless of variants."
    )
