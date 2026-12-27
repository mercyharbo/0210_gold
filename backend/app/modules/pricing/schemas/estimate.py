from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StrictBool, model_validator

from app.modules.pricing.schemas.gold import GoldBody, Karat, PositiveRate

Money = Annotated[Decimal, Field(ge=0, max_digits=16, decimal_places=2)]
Percent = Annotated[Decimal, Field(ge=0, lt=100, max_digits=5, decimal_places=2)]
Whole = Annotated[int, Field(gt=0, le=99999999999999, strict=True)]
Mode = Literal["selling", "profit", "discount"]
Status = Literal["loss", "break_even", "below_target", "target_met"]


class CostEstimateBody(GoldBody):
    mode: Mode = "selling"
    supplier_cost: PositiveRate | None = Field(None, description="Total supplier quote in NGN. Omit for gold by weight.")
    karat: Karat | None = None
    weight_grams: Annotated[Decimal, Field(gt=0, le=999999999, max_digits=12, decimal_places=3)] | None = None
    supplier_rate: PositiveRate | None = Field(None, description="Hypothetical NGN/g for this alloy instead of a saved rate.")
    supplier_revision: UUID | None = Field(None, description="Reviewed supplier revision when using a saved rate.")
    workmanship_included: StrictBool = Field(True, description="Clear only for separately billed workmanship.")
    workmanship: Money = Decimal(0)
    procurement_transport: Money = Decimal(0)
    customs: Money = Decimal(0)
    local_transport: Money = Decimal(0)
    packaging: Money = Decimal(0)
    customer_delivery: Money = Field(Decimal(0), description="Actual delivery expense. No shipping revenue assumed.")
    other_order_costs: Money = Decimal(0)
    contingency: Money = Decimal(0)
    payment_fee_fixed: Money = Decimal(0)
    payment_fee_percent: Percent = Decimal(0)
    payment_fee_cap: PositiveRate | None = Field(None, description="Maximum combined fixed and percentage fee in NGN.")
    target_contribution_percent: Percent = Field(Decimal(10), description="Target share of selling total after supplied costs and fees.")
    selling_price: Whole | None = Field(None, description="Original whole NGN price for profit and discount modes.")
    discount_amount: Whole | None = Field(None, description="Fixed whole NGN reduction, exclusive of discount_percent.")
    discount_percent: Annotated[Decimal, Field(gt=0, lt=100, max_digits=4, decimal_places=2)] | None = None

    @model_validator(mode="after")
    def validate_inputs(self):
        if self.karat:
            if self.supplier_cost is not None or not self.weight_grams or (self.supplier_rate is None) == (self.supplier_revision is None):
                raise ValueError("Gold requires weight and either a saved supplier revision or a manual rate.")
        elif self.supplier_cost is None or self.weight_grams or self.supplier_rate or self.supplier_revision:
            raise ValueError("Enter a supplier total or choose gold by weight.")
        if self.workmanship_included and self.workmanship:
            raise ValueError("Do not add workmanship already included in the supplier quote.")
        if self.payment_fee_percent + self.target_contribution_percent >= 100:
            raise ValueError("Payment fee and target contribution percentages must total less than 100.")
        if (self.mode == "selling") != (self.selling_price is None):
            raise ValueError("Enter an original selling price only for profit or discount calculations.")
        discounts = sum(value is not None for value in (self.discount_amount, self.discount_percent))
        if discounts != int(self.mode == "discount"):
            raise ValueError("Choose one discount only in discount mode.")
        if self.discount_amount and self.discount_amount >= self.selling_price:
            raise ValueError("Discount must be less than the original price.")
        return self


class PriceOutcome(BaseModel):
    total: int
    fee: Decimal
    contribution: Decimal
    percent: Decimal
    status: Status


class CostEstimateData(BaseModel):
    currency: Literal["NGN"] = "NGN"
    mode: Mode
    supplier_cost: Decimal
    supplier_rate: Decimal | None = None
    order_costs: Decimal
    estimated_payment_fee: Decimal
    proposed_total: int = Field(description="Minimum whole NGN price meeting the requested contribution target.")
    break_even: int = Field(description="Minimum whole NGN price covering costs and fees.")
    suggested_rate: Decimal | None = Field(None, description="All-inclusive NGN/g rounded up to kobo for this weight.")
    evaluated_total: int
    estimated_contribution: Decimal
    contribution_percent: Decimal
    status: Status
    target_percent: Decimal
    original_price: int | None = None
    discount: int = 0
    max_break_even_discount: int | None = None
    max_target_discount: int | None = None
    current_rate: Decimal | None = None
    current: PriceOutcome | None = None
    warnings: list[str]
