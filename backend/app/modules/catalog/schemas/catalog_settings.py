from datetime import datetime
from decimal import Decimal

from pydantic import Field

from app.modules.catalog.schemas.catalog import CatalogBody, Karat, Money
from app.modules.pricing.schemas.gold import PositiveRate
from typing import Literal


class SettingsBody(CatalogBody):
    store_name: str = Field(default="0210 Gold", min_length=1, max_length=200)
    support_email: str = Field(default="", max_length=320, pattern=r"^$|^[^\s@]+@[^\s@]+\.[^\s@]+$")
    support_phone: str = Field(default="", max_length=40)
    store_address: str = Field(default="", max_length=1000)
    business_hours: str = Field(default="", max_length=300)
    whatsapp_number: str = Field(default="", max_length=40, description="Optional public WhatsApp contact.")
    delivery_coverage: str = Field(default="", max_length=300, description="Confirmed coverage information only. Does not restrict checkout.")
    delivery_min_days: int | None = Field(default=None, ge=1, le=365, strict=True)
    delivery_max_days: int | None = Field(default=None, ge=1, le=365, strict=True)
    delivery_day_type: Literal["business", "calendar"] | None = Field(default=None, description="Set only with both delivery bounds.")
    primary_currency: str = Field(default="NGN", pattern="^NGN$")
    gbp_rate: Money = Decimal(0)
    usd_rate: Money = Decimal(0)
    local_shipping_fee: Money = Decimal(0)
    uk_shipping_rate_per_kg: Money = Decimal(0)
    free_shipping_threshold: Money = Decimal(0)


class RateBody(CatalogBody):
    rates: dict[Karat, PositiveRate] = Field(description="Retired bulk input. No rates are changed.")


class RateData(CatalogBody):
    karat: Karat
    rate: Money
    updated_at: datetime
    revision: str | None = None
    basis: Literal["supplier", "selling"]
    source_label: str = "Legacy manual rate"
    observed_at: datetime | None = None
    expires_at: datetime | None = Field(default=None, description="Market cutoff. Null for manual rates. Expired rows remain editable but cannot price purchases.")
