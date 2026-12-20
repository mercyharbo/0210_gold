from typing import Literal

from pydantic import BaseModel, Field

Buyer = Literal["all", "unpaid", "paying", "once", "repeat"]
CustomerSort = Literal["joined", "name", "orders", "paid_orders", "paid_total"]
Direction = Literal["asc", "desc"]


class CustomerMetrics(BaseModel):
    total_customers: int = Field(ge=0, description="All customer-role profiles.")
    new_customers: int = Field(ge=0, description="Joined in the last 30 rolling days, inclusive, UTC.")
    paying_customers: int = Field(ge=0, description="At least one currently paid account order, all time.")
    repeat_buyers: int = Field(ge=0, description="At least two currently paid account orders, all time.")
