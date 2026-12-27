from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, Field, StrictBool, model_validator

from app.modules.pricing.schemas.gold import GoldBody, Karat, PositiveRate

Markup = Annotated[Decimal, Field(gt=0, le=100, decimal_places=2, description="Percentage markup on cost, up to 100.")]


class MarketSelection(GoldBody):
    observation_id: UUID = Field(description="Latest reviewed market observation.")
    karat: Karat
    expected_revision: UUID | None = Field(description="Current selling revision or null for a new rate.")
    supplier_revision: UUID | None = Field(description="Reviewed supplier revision or null if absent.")


class MarketChoice(MarketSelection):
    rate: PositiveRate = Field(description="Market reference in NGN per alloy gram before markup.")
    supplier_rate: PositiveRate | None
    supplier_observed_at: AwareDatetime | None
    selling_rate: PositiveRate | None
    selling_expires_at: AwareDatetime | None
    suggested_rate: PositiveRate | None = Field(description="Default markup applied to a current supplier cost only.")


class MarketReview(GoldBody):
    gold_at: AwareDatetime
    fx_at: AwareDatetime
    expires_at: AwareDatetime = Field(description="Deadline for using this observation in a new approval.")
    usd_per_ounce: Decimal = Field(gt=0, description="USD per troy ounce of gold.")
    ngn_per_usd: Decimal = Field(gt=0, description="NGN per USD. Private conversion input.")
    reference_24k: PositiveRate
    default_markup_percent: Markup
    choices: list[MarketChoice] = Field(max_length=24, description="Enabled purities, ascending.")


class MarketProposal(MarketSelection):
    basis: Literal["supplier", "market", "custom"]
    markup_percent: Markup | None = Field(default=None, description="Required for supplier and market, omitted for custom.")
    custom_rate: PositiveRate | None = Field(default=None, description="Final NGN per gram for custom only. No markup added.")

    @model_validator(mode="after")
    def check_basis(self):
        custom = self.basis == "custom"
        if custom != (self.custom_rate is not None) or custom == (self.markup_percent is not None):
            raise ValueError("Use a custom rate alone or enter a markup for supplier or market pricing.")
        return self


class MarketPreview(GoldBody):
    proposal: MarketProposal
    selling_rate: PositiveRate
    change: Decimal | None = Field(description="Signed NGN/g difference from the last selling rate.")
    change_percent: Decimal | None
    gross_spread: Decimal | None = Field(description="NGN/g above supplier cost before other expenses.")
    warnings: list[str] = Field(description="Review and explicitly acknowledge all warnings before approval.")


class Approval(MarketProposal):
    confirmed_rate: PositiveRate = Field(description="Exact preview selling rate in NGN/g.")
    acknowledge_warnings: StrictBool = Field(default=False, description="Required when the preview contains warnings.")
