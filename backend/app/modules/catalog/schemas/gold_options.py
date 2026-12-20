from decimal import Decimal
from typing import Annotated
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.modules.pricing.schemas.gold import Karat


class GoldOptionBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: UUID | None = None
    karat: Karat
    weight_grams: Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=3, examples=["2.125"])]
    max_weight_grams: int | None = Field(None, ge=1, le=999999999, strict=True,
        examples=[20],
        description="Whole-gram range from 1 to this maximum, sharing this row's piece stock. Null retains an exact-weight option. Range rows require weight_grams=1; no automatic conversion.")
    stock: int = Field(ge=0, le=2147483647, strict=True)
    expected_stock: int | None = Field(None, ge=0, le=2147483647, strict=True,
        description="Required with an existing ID when saving: send that option's last-read stock, even if unchanged. A concurrent sale/edit returns 409 STOCK_CHANGED rather than restoring stale stock. Not required on newly added options.")

    @model_validator(mode="after")
    def range_minimum(self):
        if self.max_weight_grams is not None and self.weight_grams != 1:
            raise ValueError("Weight ranges start at 1 gram.")
        return self


class GoldOptionData(GoldOptionBody):
    supplier_available: bool = Field(False, description="Selectable supplier option; available_stock remains the physical piece count, which may be zero.")
    id: str
    available_stock: int = Field(ge=0, description="Pieces remaining after unexpired holds; shared across all weights in a range and across size/color choices. This is not a gram balance.")
