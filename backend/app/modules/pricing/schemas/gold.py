from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

Karat = Annotated[str, Field(pattern=r"^(?:[1-9]|1[0-9]|2[0-4])k$", description="Gold purity designation, 1k..24k. Only explicitly enabled purities can be offered.")]
PositiveRate = Annotated[Decimal, Field(gt=0, max_digits=16, decimal_places=2)]
Addition = Annotated[Decimal, Field(ge=0, max_digits=16, decimal_places=2)]
SelectedWeight = Annotated[Decimal, Field(ge=1, le=999999999, max_digits=12, decimal_places=3)]


class GoldBody(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class PurityBody(GoldBody):
    is_active: bool = False


class PurityData(PurityBody):
    karat: Karat


class ManualRateBody(GoldBody):
    rate: PositiveRate = Field(description="NGN per gram of the designated alloy. Do not apply karat/24 again.")
    basis: Literal["supplier", "selling"] = Field(
        description="Required independent rate slot. Supplier is private cost. Selling is the final all-inclusive rate per gram."
    )
    source_label: str = Field(min_length=1, max_length=200, description="Private provenance, never included in public breakdowns.")
    observed_at: AwareDatetime = Field(description="When this rate was checked, including timezone. Not a promised live feed.")
    expected_revision: UUID | None = Field(default=None, description="Required to replace a current rate; use its last-read revision. Null only when no current rate exists.")


HistoryMethod = Literal["manual", "supplier_markup", "market_markup", "custom", "market", "imported", "removed", "unknown"]


class HistoryActor(GoldBody):
    id: str
    name: str | None


class HistorySummary(GoldBody):
    selling: int
    supplier: int | None
    approvals: int


class RateVersionData(GoldBody):
    id: str
    karat: Karat
    rate: PositiveRate | None
    basis: Literal["supplier", "selling"]
    source_label: str | None
    method: HistoryMethod
    actor_name: str | None
    previous_rate: PositiveRate | None
    change: Decimal | None
    change_percent: Decimal | None
    market_reference: PositiveRate | None
    supplier_cost: PositiveRate | None
    markup_percent: Decimal | None
    gross_spread: Decimal | None
    expires_at: datetime | None
    observed_at: datetime | None = None
    recorded_at: datetime
    actor_id: str | None = None
    action: Literal["set", "removed"]


class RateHistoryPage(BaseModel):
    summary: HistorySummary
    actors: list[HistoryActor]
    items: list[RateVersionData]
    total: int
    page: int
    page_size: int


class GoldAdjustments(BaseModel):
    retail_addition_fixed: Addition = Decimal(0)
    retail_addition_per_gram: Addition = Decimal(0)
    retail_addition_percent: Annotated[Decimal, Field(ge=0, le=100, max_digits=5, decimal_places=2)] = Decimal(0)
    show_gold_breakdown: bool = Field(default=False, description="Opt-in; public breakdown requires all selected rates to have explicitly approved selling basis.")


class GoldBreakdown(BaseModel):
    currency: Literal["NGN"] = "NGN"
    karat: Karat
    weight_grams: Decimal
    selling_rate_per_gram: Decimal
    rate_revision: str | None = None
    rate_observed_at: datetime | None = None
    gold_amount: Decimal
    making_charge: Decimal
    retail_fixed: Decimal
    retail_per_gram_amount: Decimal
    retail_percentage_amount: Decimal
    rounding_adjustment: Decimal
    total: int
