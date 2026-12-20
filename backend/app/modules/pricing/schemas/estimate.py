from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, model_validator

Money = Annotated[Decimal, Field(ge=0, max_digits=16, decimal_places=2)]
Percent = Annotated[Decimal, Field(ge=0, lt=100, max_digits=5, decimal_places=2)]


class CostEstimateBody(BaseModel):
    model_config = ConfigDict(extra="forbid")

    supplier_cost: Money
    procurement_transport: Money = Decimal(0)
    packaging: Money = Decimal(0)
    customer_delivery: Money = Decimal(0)
    other_order_costs: Money = Decimal(0)
    contingency: Money = Decimal(0)
    payment_fee_fixed: Money = Decimal(0)
    payment_fee_percent: Percent = Decimal(0)
    target_contribution_percent: Percent = Decimal(0)

    @model_validator(mode="after")
    def denominator(self):
        if self.payment_fee_percent + self.target_contribution_percent >= 100:
            raise ValueError("Payment fee and target contribution percentages must total less than 100.")
        return self


class CostEstimateData(BaseModel):
    currency: str = "NGN"
    order_costs: Decimal
    estimated_payment_fee: Decimal
    proposed_total: int
    estimated_contribution: Decimal
    contribution_percent: Decimal
