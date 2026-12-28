from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, field_validator, model_validator

from app.modules.checkout.schemas.checkout import CartLine, CartQuoteBody, Naira, StrictBody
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
    """Legacy single-selection payload. Its serialization must remain stable for retries."""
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


class SaleCustomer(StrictBody):
    """Optional external sale contact, independent of website accounts."""
    name: str | None = Field(None, min_length=1, max_length=200, pattern=r"^[^\x00-\x1f\x7f]+$")
    phone: str | None = Field(None, max_length=30, pattern=r"^\+?[0-9 ()-]+$", description="7–15 digits.")
    email: str | None = Field(None, max_length=320, pattern=r"^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]+$")

    @field_validator("phone")
    @classmethod
    def phone_digits(cls, value):
        if value is not None and not 7 <= sum(char.isdigit() for char in value) <= 15:
            raise ValueError("Enter a telephone number with 7 to 15 digits.")
        return value

    @model_validator(mode="after")
    def has_contact(self):
        if not (self.name or self.phone or self.email):
            raise ValueError("Provide at least one contact field or omit the customer.")
        return self


class SaleItem(StrictBody):
    item: CartLine
    availability_mode: Literal["owned_stock", "supplier"] = Field(description="Current source for this selection.")
    unit_price: Money = Field(description="Agreed NGN per piece. Applies only to this sale.")


class SaleBatch(Collection):
    channel: Channel
    reference: Reference
    items: list[SaleItem] = Field(min_length=1, max_length=100, description="One row per distinct selection.")
    customer: SaleCustomer | None = None

    @model_validator(mode="after")
    def validate_items(self):
        # A gold option already identifies its purity. An optional matching karat
        # must not make the same selection look like a distinct line.
        CartQuoteBody(items=[
            line.item.model_copy(update={"karat": None}) if line.item.gold_option_id else line.item
            for line in self.items
        ])
        total = sum(line.unit_price * line.item.quantity for line in self.items)
        if total > Decimal("9999999999999999.99") or self.amount > total:
            raise ValueError("Use a supported sale total and collect no more than the agreed total.")
        return self


class SaleRevision(StrictBody):
    expected_collected: Money | None = Field(
        None, description="NGN already received when reviewed. A changed value rejects the write with 409. "
        "Omit only for legacy clients.",
    )


class BalancePayment(Collection, SaleRevision):
    """An additional payment against one open external sale."""


class CloseBody(SaleRevision):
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


class SaleLineData(StrictBody):
    product_id: UUID
    gold_option_id: UUID | None = None
    variant_id: UUID | None = None
    snapshot: Selection
    quantity: int = Field(ge=1, le=10000)
    line_total: Naira = Field(description="Agreed NGN per piece multiplied by this line's quantity.")


class SaleData(StrictBody):
    """Top-level selection and quantity describe the first line for older clients."""
    lines: list[SaleLineData] = Field(min_length=1, description="All selections in submission order, including the first.")
    customer: SaleCustomer | None = Field(None, description="Null when omitted or when the reader cannot record sales.")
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
