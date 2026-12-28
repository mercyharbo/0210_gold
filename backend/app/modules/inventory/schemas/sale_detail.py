from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.modules.checkout.schemas.checkout import StrictBody
from app.modules.customers.schemas.account import Page
from app.modules.inventory.schemas.ledger import Money, SaleData


class SaleEvent(StrictBody):
    created_at: datetime = Field(description="When staff recorded the event, in UTC.")
    actor_id: str | None = Field(description="Staff identifier, if recorded.")
    actor_name: str | None = Field(description="Current staff display name if the profile is available.")


class SalePayment(SaleEvent):
    id: UUID = Field(description="Receipt movement UUID.")
    kind: Literal["sale", "balance"] = Field(description="Initial receipt or later collection.")
    receipt: str = Field(description="External receipt reference, never a payment credential.")
    amount: Money = Field(description="Amount received on this receipt in NGN.")


class SaleClosure(SaleEvent):
    action: Literal["cancelled", "returned"]
    reason: str = Field(description="Staff explanation for closing the whole sale.")
    restored_quantity: int = Field(ge=0, description="Total owned pieces restored across all lines.")


class SaleDetail(StrictBody):
    sale: SaleData = Field(description="Current totals, all sold selections and authorised customer details.")
    payments: Page[SalePayment] = Field(description="Newest receipts first. Product-only movements are excluded.")
    closure: SaleClosure | None = Field(description="Recorded closure if available. Does not establish a refund.")
