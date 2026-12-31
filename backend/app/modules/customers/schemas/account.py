from datetime import datetime
from typing import Generic, Literal, TypeVar
from uuid import UUID
from pydantic import Field, ValidationInfo, field_validator
from app.modules.identity.schemas.auth import ProfileData
from app.modules.checkout.schemas.checkout import StrictBody
from app.modules.catalog.schemas.catalog import PriceData
from app.modules.locations.services.locations import nigeria_locations, validate_nigerian_state

T = TypeVar("T")


class Page(StrictBody, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int


class ProfilePatch(StrictBody):
    first_name: str | None = Field(None, min_length=1, max_length=100,
        description="Contact given name, 1–100 characters. Null clears it; omitted leaves it unchanged.")
    last_name: str | None = Field(None, min_length=1, max_length=100,
        description="Contact family name, 1–100 characters. Null clears it; omitted leaves it unchanged.")
    phone: str | None = Field(None, pattern=r"^\+?[0-9 ()-]{7,30}$",
        description="Optional leading + followed by 7–30 digits, spaces, parentheses or hyphens. Null clears it; omitted leaves it unchanged.")
    model_config = {"extra": "forbid", "json_schema_extra": {"examples": [{
        "first_name": "Ada", "last_name": "James", "phone": "+2348012345678"}]}}


class PreferencesBody(StrictBody):
    category_ids: list[UUID] = Field(max_length=100,
        description="Required complete replacement of preferences. Up to 100 unique active category UUIDs; an explicit empty list clears selections.")

    @field_validator("category_ids")
    @classmethod
    def unique(cls, values):
        if len(values) != len(set(values)):
            raise ValueError("Category IDs must be unique.")
        return values


class AddressBody(StrictBody):
    label: str | None = Field(None, max_length=100, description="Optional address label, for example Home. Null means no label.")
    recipient_name: str = Field(min_length=2, max_length=200, description="Required recipient name, 2–200 characters.")
    phone: str = Field(pattern=r"^\+?[0-9 ()-]{7,30}$", description="Required phone: optional + then 7–30 digits, spaces, parentheses or hyphens.")
    address_line_1: str = Field(min_length=5, max_length=1000, description="Required street/building address, 5–1000 characters.")
    address_line_2: str | None = Field(None, max_length=1000, description="Optional additional address information; null means absent.")
    country: Literal["Nigeria"] = Field("Nigeria", description="Only Nigeria is supported. Cannot be changed through PATCH.")
    state: str = Field(min_length=1, max_length=100, description="Exact value from GET /v1/locations/states.")
    local_area: str = Field(min_length=1, max_length=100, description="Exact LGA from GET /v1/locations/local-areas for state; not a city/town.")
    locality: str | None = Field(None, max_length=150, description="Optional city/town/neighbourhood free text, separate from the LGA.")
    postal_code: str | None = Field(None, max_length=20, description="Optional postal code; at most 20 characters. No postal-code lookup is performed.")
    delivery_notes: str | None = Field(None, max_length=1000, description="Optional delivery instructions; at most 1000 characters.")

    @field_validator("state")
    @classmethod
    def known_state(cls, value: str) -> str:
        return validate_nigerian_state(value)

    @field_validator("local_area")
    @classmethod
    def matching_local_area(cls, value: str, info: ValidationInfo) -> str:
        state = info.data.get("state")
        if state is not None and value not in nigeria_locations()[state]:
            raise ValueError("Choose a local government area belonging to the selected state.")
        return value


class AddressCreate(AddressBody):
    is_default: bool = Field(False, description="Make this address default. The first saved address becomes default automatically, even if false.")


class AddressPatch(StrictBody):
    """Omitted fields stay unchanged; null clears only optional address fields."""
    label: str | None = Field(None, max_length=100)
    recipient_name: str | None = Field(None, min_length=2, max_length=200, description="Omit to keep the name; explicit null is rejected when the merged address is validated.")
    phone: str | None = Field(None, pattern=r"^\+?[0-9 ()-]{7,30}$", description="Omit to keep the phone; explicit null is rejected on merged validation.")
    address_line_1: str | None = Field(None, min_length=5, max_length=1000, description="Omit to keep the street address; explicit null is rejected on merged validation.")
    address_line_2: str | None = Field(None, max_length=1000)
    state: str | None = Field(None, max_length=100, description="Omit to keep; null is rejected. Send the matching local_area when changing state.")
    local_area: str | None = Field(None, max_length=100, description="Omit to keep; null is rejected. The merged state/LGA pair must be valid.")
    locality: str | None = Field(None, max_length=150)
    postal_code: str | None = Field(None, max_length=20)
    delivery_notes: str | None = Field(None, max_length=1000)


class AddressData(AddressBody):
    id: str = Field(description="Server-owned address UUID, used in address endpoint paths.")
    is_default: bool = Field(description="Whether this is the customer's current default address.")
    created_at: datetime = Field(description="Server-owned ISO 8601 creation timestamp.")


class WishlistData(StrictBody):
    product_id: str = Field(description="Saved product UUID used for removal, even when unlisted.")
    name: str = Field(description="Current public name or a neutral placeholder for unlisted pieces.")
    slug: str = Field(description="Current storefront slug, empty when unlisted.")
    listed: bool = Field(description="Product and category are public. Only link listed items.")
    availability_mode: Literal["owned_stock", "supplier"] | None = Field(description="Null when unlisted.")
    starting_from: bool = Field(description="Display the whole NGN price as a starting price.")
    available_variants: int = Field(ge=0, description="Currently orderable size/colour combinations. Zero for non-variant or unavailable items.")
    display_price: PriceData
    image_url: str | None
    image_alt: str | None
    available: bool = Field(description="True for listed, positively priced items with unreserved stock or supplier availability.")
    created_at: datetime


class CustomerData(StrictBody):
    profile: ProfileData
    order_count: int = Field(ge=0, description="All orders linked to the account, regardless of status.")
    purchase_count: int = Field(ge=0, description="Paid orders accepted by the store or exempt from acceptance.")
    purchase_total: str = Field(pattern=r"^\d+\.\d{2}$", description="NGN total of those purchases including delivery.")
    paid_order_count: int = Field(ge=0, description="Gross paid order count, including pending and declined decisions.")
    paid_total: str = Field(description="Sum of currently paid orders in NGN, two decimal places.")
