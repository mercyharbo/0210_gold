from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, model_validator

from app.modules.checkout.schemas.checkout import CartLine, Naira, StrictBody
from app.modules.pricing.schemas.gold import Karat

Channel = Literal["instagram", "whatsapp", "offline"]
Status = Literal["deposit", "completed", "returned", "cancelled"]
Money = Annotated[Decimal, Field(gt=0, max_digits=18, decimal_places=2, description="Positive NGN, never kobo.")]
Reference = Annotated[str, Field(pattern=r"^[A-Za-z0-9_.:-]{1,100}$", description="Unique business identifier. Case insensitive.")]
Reason = Annotated[str, Field(min_length=1, max_length=500)]


class Collection(StrictBody):
    receipt: Reference
    amount: Money = Field(description="Amount actually collected outside the website in NGN.")


class SaleBody(Collection):
    channel: Channel
    reference: Reference
    item: CartLine
    availability_mode: Literal["owned_stock", "supplier"] = Field(description="Must match current product sourcing.")
    unit_price: Money = Field(description="Agreed external price per piece in NGN. Never changes storefront pricing.")

    @model_validator(mode="after")
    def check_total(self):
        total = self.unit_price * self.item.quantity
        if total > Decimal("9999999999999999.99") or self.amount > total:
            raise ValueError("Use a supported sale total and collect no more than the agreed total.")
        return self


class CloseBody(StrictBody):
    action: Literal["cancelled", "returned"]
    restock: bool = Field(strict=True, description="True only for saleable owned pieces physically recovered.")
    reason: Reason


class Adjustment(StrictBody):
    variant_id: UUID | None = Field(None, description="Required for a product with independent size or colour stock.")
    product_id: UUID
    gold_option_id: UUID | None = None
    kind: Literal["receipt", "correction"]
    change: int = Field(strict=True, ge=-2147483647, le=2147483647, description="Signed piece count. Receipts must be positive.")
    reason: Reason

    @model_validator(mode="after")
    def check_change(self):
        if not self.change or (self.kind == "receipt" and self.change < 0):
            raise ValueError("Record a positive receipt or a nonzero correction.")
        return self


class Selection(StrictBody):
    variant_sku: str | None = None
    name: str
    sku: str | None
    availability_mode: Literal["owned_stock", "supplier"]
    unit_price: Money
    weight_grams: Decimal | None = None
    karat: Karat | None = None
    size: str | None = None
    color: str | None = None


class SaleData(StrictBody):
    variant_id: UUID | None = None
    id: UUID
    channel: Channel
    reference: str
    product_id: UUID
    gold_option_id: UUID | None = None
    snapshot: Selection
    quantity: int
    status: Status
    total: Naira
    collected: Naira
    created_at: datetime

    balance_due: Naira = Field(description="Uncollected NGN on open deposits, zero on closed sales.")


class MovementData(StrictBody):
    variant_id: UUID | None = None
    id: UUID
    product_id: UUID
    gold_option_id: UUID | None = None
    sale_id: UUID | None = None
    order_id: UUID | None = None
    actor_id: str | None = None
    kind: Literal["sale", "balance", "returned", "cancelled", "receipt", "correction", "website", "catalog"]
    stock_before: int = Field(description="Product physical pieces before this entry.")
    stock_after: int = Field(description="Product physical pieces after this entry.")
    amount: Naira = Field(description="External collection in NGN. Zero for non-collection entries.")
    receipt: str | None = None
    reason: str
    created_at: datetime


class ChannelData(StrictBody):
    channel: Literal["instagram", "whatsapp", "offline", "website"]
    basis: Literal["staff_recorded", "bachs_verified"]
    gross_collected: Decimal = Field(description="NGN receipts during the period including deposits, before returns or refunds.")
    receipts: int
