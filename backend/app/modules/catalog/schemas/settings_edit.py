from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, field_validator, model_validator

from app.modules.catalog.schemas.catalog import CatalogBody, Money
from app.modules.catalog.schemas.catalog_settings import SettingsBody

Mode = Literal["included", "flat", "threshold"]
Days = Annotated[int, Field(ge=1, le=365, strict=True)]
Phone = Annotated[str, Field(max_length=40, pattern=r"^$|^\+?[0-9][0-9 ()-]*$")]


class EditStamp(CatalogBody):
    revision: UUID
    actor_id: str
    actor_name: str | None
    updated_at: datetime = Field(description="UTC time of the last successful section write.")


class AdminSettings(SettingsBody):
    delivery_mode: Mode
    general_edit: EditStamp | None = Field(None, description="Null for an unversioned business section.")
    delivery_edit: EditStamp | None = Field(None, description="Null for an unversioned delivery section.")


class Revision(CatalogBody):
    expected_revision: UUID | None = Field(description="Last reviewed section revision. Send null for an untouched section.")


class GeneralEdit(Revision):
    section: Literal["general"]
    store_name: str = Field(min_length=1, max_length=200)
    support_email: str = Field(max_length=320, pattern=r"^$|^[^\s@]+@[^\s@]+\.[^\s@]+$")
    support_phone: Phone
    whatsapp_number: Phone
    store_address: str = Field(max_length=1000)
    business_hours: str = Field(max_length=300)

    @field_validator("support_phone", "whatsapp_number")
    @classmethod
    def contacts(cls, number):
        if number and not 7 <= sum(c.isdigit() for c in number) <= 15:
            raise ValueError("Enter 7 to 15 digits for each phone number.")
        return number


class DeliveryTerms(CatalogBody):
    delivery_mode: Mode = Field(description="Included requires two zero amounts. Flat requires only a fee. Threshold requires both positive.")
    local_shipping_fee: Money
    free_shipping_threshold: Money = Field(description="Subtotal in NGN at or above which the delivery fee is waived.")

    @model_validator(mode="after")
    def amounts(self):
        expected = {"included": (False, False), "flat": (True, False), "threshold": (True, True)}
        if (bool(self.local_shipping_fee), bool(self.free_shipping_threshold)) != expected[self.delivery_mode]:
            raise ValueError("Check the delivery fee and threshold for this mode.")
        return self


class DeliveryEdit(Revision, DeliveryTerms):
    section: Literal["delivery"]
    delivery_coverage: str = Field(max_length=300, description="Public text only. Leave empty until confirmed.")
    delivery_min_days: Days | None
    delivery_max_days: Days | None
    delivery_day_type: Literal["business", "calendar"] | None

    @model_validator(mode="after")
    def schedule(self):
        bounds = (self.delivery_min_days, self.delivery_max_days, self.delivery_day_type)
        if any(bounds) and (not all(bounds) or self.delivery_min_days > self.delivery_max_days):
            raise ValueError("Use an ordered delivery range and day type or leave all three blank.")
        return self


class DeliveryPreview(DeliveryTerms):
    subtotal: Money = Field(gt=0, description="Positive sample order subtotal in NGN.")


class DeliveryExample(CatalogBody):
    currency: Literal["NGN"] = "NGN"
    subtotal: Decimal
    delivery: Decimal
    total: Decimal
