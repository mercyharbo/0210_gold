from datetime import date
from decimal import Decimal

from pydantic import BaseModel, Field

from app.modules.checkout.schemas.checkout import StrictBody
from app.modules.customers.schemas.account import Page
from app.modules.inventory.schemas.ledger import Channel, Reference, SaleData, Status


class SaleFilters(BaseModel):
    page: int = Field(1, ge=1, le=10000000, description="One-based page, newest sales first.")
    page_size: int = Field(20, ge=1, le=100, description="Maximum number of sales per page.")
    channel: Channel | None = Field(None, description="Exact external sales channel.")
    status: Status | None = Field(None, description="Current sale status. Completed means fully paid.")
    reference: Reference | None = Field(None, description="Exact sale reference, ignoring case.")
    q: str = Field("", max_length=100, pattern=r"^[^\u0000]*$", description=(
        "Literal substring of a sale reference, saved product name, SKU or variant SKU. "
        "Case-insensitive, with outer spaces ignored."
    ))
    date_from: date | None = Field(None, description="First sale creation date in Lagos, inclusive.")
    date_to: date | None = Field(None, description="Last sale creation date in Lagos, inclusive.")
    outstanding_only: bool = Field(False, description="Restrict to open deposits with money still due.")


class SaleSummary(StrictBody):
    total: Decimal = Field(ge=0, decimal_places=2, description="Agreed NGN on deposits and completed sales.")
    collected: Decimal = Field(ge=0, decimal_places=2, description="NGN received to date on those sales.")
    balance_due: Decimal = Field(ge=0, decimal_places=2, description="Unpaid NGN on open deposits.")
    open_deposits: int = Field(ge=0, description="Number of open deposits with a positive balance.")


class SaleHistory(Page[SaleData]):
    summary: SaleSummary = Field(description="Across all filtered sales before pagination. Closed reversals excluded.")
