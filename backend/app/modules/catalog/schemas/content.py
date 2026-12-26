"""Typed, bounded product information; no executable HTML contract."""
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

ProductType = Literal["jewellery", "clothing", "footwear", "bag", "accessory", "other"]
Audience = Literal["women", "men", "unisex", "children"]
GuideKind = Literal["care", "sizing", "authenticity"]
Dimension = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=3, description="Millimetres, not centimetres.")]


class GuideBody(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    kind: GuideKind
    title: str = Field(min_length=1, max_length=150)
    content_markdown: str = Field(min_length=1, max_length=20000,
                                  description="Markdown source. Render with raw HTML disabled and safe URL handling.")
    is_active: bool = Field(default=False, description="Only active guides are embedded in public product responses.")


class GuideData(GuideBody):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: datetime
    updated_at: datetime


class GuidePage(BaseModel):
    items: list[GuideData]
    total: int
    page: int
    page_size: int


class ProductContent(BaseModel):
    product_type: ProductType = "other"
    audiences: list[Audience] = Field(default_factory=list, max_length=4)
    short_description: str = Field(default="", max_length=500, description="Plain-text introduction; empty for unmigrated records.")
    extended_description_markdown: str = Field(default="", max_length=30000,
                                               description="Markdown source, never trusted HTML. Legacy description remains separate.")
    key_highlights: list[Annotated[str, Field(min_length=1, max_length=300)]] = Field(default_factory=list, max_length=20)
    material: str | None = Field(default=None, min_length=1, max_length=300)
    length_mm: Dimension | None = None
    width_mm: Dimension | None = None
    height_mm: Dimension | None = None
    authenticity_information: str | None = Field(default=None, min_length=1, max_length=5000,
                                                 description="Owner-verified product facts only; no generated certifications or guarantees.")
    care_guide_id: UUID | None = None
    size_guide_id: UUID | None = None
    authenticity_guide_id: UUID | None = Field(
        default=None, description="Shared authenticity guide UUID. Omit to retain on edit or send null to unlink. Independent of product facts."
    )
    related_product_ids: list[UUID] = Field(default_factory=list, max_length=12,
                                           description="Ordered curated suggestions, not bundles or inventory dependencies.")

    @model_validator(mode="after")
    def unique_content_values(self):
        if len(set(self.audiences)) != len(self.audiences):
            raise ValueError("Audiences must not contain duplicates.")
        if len(set(self.related_product_ids)) != len(self.related_product_ids):
            raise ValueError("Related products must not contain duplicates.")
        return self
