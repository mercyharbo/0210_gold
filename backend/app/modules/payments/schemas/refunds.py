from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field

from app.modules.checkout.schemas.checkout import Naira, StrictBody

RefundStatus = Literal["requested", "submitting", "processing", "failed", "confirmed", "review", "manual"]
ProviderId = Annotated[str, Field(pattern=r"^rfnd_[A-Za-z0-9_-]+$", max_length=200)]


class RefundRequest(StrictBody):
    retry_of: UUID | None = Field(None, description="Only for an explicit retry after verified failure. Supply the failed local attempt ID.")


class RefundLookup(StrictBody):
    provider_id: ProviderId | None = Field(None, description="Bachs refund ID for recovery after a lost response. Must match the saved reference.")


class RefundData(StrictBody):
    order_id: UUID
    status: RefundStatus
    amount: Naira
    currency: Literal["NGN"]
    attempt_id: UUID | None = Field(None, description="Local attempt UUID used as the provider reference and idempotency key.")
    provider_id: ProviderId | None = None
    updated_at: datetime
