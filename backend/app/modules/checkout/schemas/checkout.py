from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator, model_validator
from app.modules.locations.services.locations import nigeria_locations
from app.modules.pricing.schemas.gold import GoldBreakdown, Karat, SelectedWeight

Naira = Annotated[Decimal, Field(ge=0, max_digits=18, decimal_places=2,
                               description="NGN decimal amount, e.g. 5000.50; never kobo.")]


CheckoutType = Literal["guest", "signed_in"]


class StrictBody(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class ShippingBody(StrictBody):
    name: str = Field(min_length=2, max_length=200, description="Recipient's full name.")
    phone: str = Field(pattern=r"^\+?[0-9 ()-]{7,30}$", description="Delivery contact telephone.")
    address: str = Field(min_length=5, max_length=1000, description="Street address; not a saved-address identifier.")
    country: Literal["Nigeria"] = "Nigeria"
    state: str = Field(min_length=1, max_length=100, description="State/FCT from the bundled Nigerian dataset.")
    local_area: str = Field(min_length=1, max_length=100, description="Local government area belonging to that state.")

    locality: str | None = Field(default=None, max_length=200, description="Optional city, town or landmark; not the LGA.")

    @model_validator(mode="after")
    def valid_location(self):
        if self.local_area not in nigeria_locations().get(self.state, []):
            raise ValueError("Choose a valid Nigerian state and local government area.")
        return self


class CartLine(StrictBody):
    model_config = ConfigDict(json_schema_extra={"examples": [{
        "product_id": "00000000-0000-4000-8000-000000000001", "quantity": 1,
        "variant_id": "00000000-0000-4000-8000-000000000002"}]})
    variant_id: UUID | None = Field(None, description="Required for variant products. Omit gold fields. Size and colour are derived and must match if sent.")
    product_id: UUID
    quantity: int = Field(ge=1, le=10000, strict=True, description="Number of pieces, not grams. Stock is checked against the selected variant, gold option or shared product.")
    size: str | None = Field(default=None, max_length=60)
    color: str | None = Field(default=None, max_length=60)
    karat: Karat | None = None
    gold_option_id: UUID | None = Field(None, description="Exact gold option or carat-range ID; required for option-priced products. Range purchases also require weight_grams. Amounts are calculated only by the backend.")
    weight_grams: SelectedWeight | None = Field(None,
        examples=[5],
        description="Required decimal grams per piece for a range, 1..saved maximum with up to three decimal places. Prefer decimal strings. Quantity still counts pieces. Omit for exact/legacy options.")


class CartQuoteBody(StrictBody):
    items: list[CartLine] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def unique_lines(self):
        keys = [(item.product_id, item.variant_id) if item.variant_id else
                (item.product_id, item.size, item.color, item.karat, item.gold_option_id, item.weight_grams)
                for item in self.items]
        if len(keys) != len(set(keys)):
            raise ValueError("Merge identical product and option combinations into one line.")
        return self


class QuoteBody(CartQuoteBody):
    shipping: ShippingBody
    checkout_type: CheckoutType = "signed_in"
    email: str | None = Field(default=None, validate_default=True, min_length=3, max_length=320, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", description="Required guest email; signed-in orders use the verified account email.")

    @field_validator("email")
    @classmethod
    def guest_email(cls, value, info: ValidationInfo):
        if info.data.get("checkout_type") == "guest" and not value:
            raise ValueError("An email address is required for guest checkout.")
        return value


class LineData(StrictBody):
    variant_id: UUID | None = None
    variant_sku: str | None = Field(None, description="Saved selection code, separate from the parent SKU.")
    availability_mode: Literal["owned_stock", "supplier"] = Field("owned_stock", description="Purchase-time sourcing mode. Supplier purchases await merchant acceptance after payment; not physical stock or a delivery guarantee.")
    pricing_rate_revision: str | None = Field(default=None, description="Opaque saved rate revision; no private supplier amount/provenance. Historical lines may omit it.")
    price_breakdown: GoldBreakdown | None = None
    sku: str | None = Field(default=None, max_length=40, description="Server-assigned product code captured when quoted/purchased. Null on unmapped or historical lines; never an input identifier.")
    gold_option_id: str | None = Field(None, description="Saved selected combination ID; null for historical/legacy lines.")
    weight_grams: Decimal | None = Field(None, description="Saved exact grams per piece; quantity is separate. Null for historical lines without this field.")
    product_id: str
    name: str
    slug: str
    quantity: int
    size: str | None
    color: str | None
    karat: str | None
    unit_price: Naira
    line_total: Naira


class QuoteData(StrictBody):
    checkout_type: CheckoutType = "signed_in"
    id: str
    items: list[LineData]
    shipping: ShippingBody
    subtotal: Naira
    delivery: Naira
    total: Naira
    currency: Literal["NGN"] = "NGN"
    expires_at: datetime = Field(description="UTC expiry, five minutes after creation. Quote does not reserve stock.")


class CartQuoteData(StrictBody):
    items: list[LineData]
    subtotal: Naira
    currency: Literal["NGN"] = "NGN"
    delivery: None = Field(default=None, description="Unknown until shipping is validated; never zero.")
    total: None = Field(default=None, description="Not a payable total until checkout quote.")


class GuestSessionData(StrictBody):
    expires_at: datetime = Field(description="Guest access expiry; secret is only in an HttpOnly cookie.")


class OrderBody(StrictBody):
    checkout_type: CheckoutType = "signed_in"
    quote_id: UUID = Field(description="An unexpired quote owned by this customer or guest session. No prices are accepted.")
