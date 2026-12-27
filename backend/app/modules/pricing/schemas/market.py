from uuid import UUID

from pydantic import AwareDatetime, Field

from app.modules.pricing.schemas.gold import GoldBody, Karat, PositiveRate


class Approval(GoldBody):
    observation_id: UUID = Field(description="Latest reviewed market observation.")
    karat: Karat
    rate: PositiveRate = Field(description="Confirm the exact displayed reference in NGN per alloy gram.")
    expected_revision: UUID | None = Field(description="Current selling rate revision or explicit null for a new rate.")


class MarketReview(GoldBody):
    gold_at: AwareDatetime
    fx_at: AwareDatetime
    expires_at: AwareDatetime
    choices: list[Approval] = Field(description="Enabled purities with their proposed NGN per gram and current selling revision.")
