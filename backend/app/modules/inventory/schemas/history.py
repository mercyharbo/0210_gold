from datetime import date
from decimal import Decimal
from uuid import UUID

from pydantic import Field

from app.modules.checkout.schemas.checkout import StrictBody
from app.modules.customers.schemas.account import Page
from app.modules.inventory.schemas.ledger import MovementData, MovementKind


class MovementFilters(StrictBody):
    page: int = Field(1, ge=1, le=10000000, description="One-based history page.")
    page_size: int = Field(20, ge=1, le=100, description="Maximum entries on this page.")
    product_id: UUID | None = Field(None, description="Exact product UUID, including removed products.")
    sale_id: UUID | None = Field(None, description="Exact external sale UUID.")
    kind: MovementKind | None = Field(None, description="Restrict to a single movement type.")
    date_from: date | None = Field(None, description="First Lagos calendar date, inclusive.")
    date_to: date | None = Field(None, description="Last Lagos calendar date, inclusive.")
    q: str = Field("", max_length=120, pattern=r"^[^\x00]*$",
                   description="Literal search by current product name, SKU, variant SKU, sale reference, receipt or UUID.")


class HistoryEntry(MovementData):
    product_name: str | None = Field(None, description="Current name, null for a removed product.")
    sku: str | None = Field(None, description="Current product SKU if assigned.")
    variant_sku: str | None = Field(None, description="Variant SKU if available.")
    karat: str | None = Field(None, description="Gold option purity, when retained.")
    weight_grams: Decimal | None = Field(None, description="Exact or minimum option weight in grams.")
    max_weight_grams: int | None = Field(None, description="Current upper bound for a shared range.")
    actor_name: str | None = Field(None, description="Current staff name when available.")
    sale_reference: str | None = Field(None, description="External sale reference, including balance and closure entries.")


class MovementHistory(Page[HistoryEntry]):
    pieces_in: int = Field(ge=0, description="Recorded increases over all matching entries.")
    pieces_out: int = Field(ge=0, description="Absolute recorded decreases over all matching entries.")
