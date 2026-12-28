from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field

from app.modules.checkout.schemas.checkout import Naira, StrictBody
from app.modules.orders.schemas.acceptance import AcceptanceStatus
from app.modules.orders.schemas.orders import OrderStatus
from app.modules.fulfilment.schemas.operations import FulfilmentStatus

OverviewPeriod = Literal["7d", "30d", "90d"]
# Aggregates can exceed an individual order's monetary limit.
OverviewMoney = Annotated[Decimal, Field(ge=0, decimal_places=2)]


class OverviewMetrics(StrictBody):
    accepted_sales: OverviewMoney = Field(description="NGN receipts including delivery for accepted and legacy paid orders only.")
    accepted_orders: int = Field(ge=0, description="Paid orders in accepted_sales by original receipt date.")
    payment_received: OverviewMoney = Field(description="Verified NGN receipts, including delivery; each currently paid order counted once.")
    paid_orders: int = Field(ge=0)
    average_order_value: OverviewMoney = Field(description="Verified receipts divided by paid orders, rounded to two decimals; zero when empty.")
    orders_placed: int = Field(ge=0, description="Orders created in the reporting window, including guest orders and all statuses.")


class OverviewDay(StrictBody):
    date: date
    payment_received: OverviewMoney
    paid_orders: int = Field(ge=0)


class OverviewProduct(StrictBody):
    product_id: str | None = Field(description="Current catalog ID, or null when deleted. Never use a deleted ID as an editor link.")
    name: str = Field(description="Saved order-item name; no current price is substituted.")
    quantity: int = Field(ge=1)
    amount: OverviewMoney = Field(description="Saved item price times purchased quantity; excludes delivery.")


class OverviewOrder(StrictBody):
    id: str
    recipient_name: str
    checkout_type: Literal["guest", "signed_in"]
    created_at: datetime
    total: Naira
    status: OrderStatus
    acceptance_status: AcceptanceStatus
    fulfilment_status: FulfilmentStatus


class OverviewAttention(StrictBody):
    pending_decisions: int = Field(ge=0, description="Paid unfulfilled orders awaiting acceptance.")
    awaiting_preparation: int = Field(ge=0, description="Accepted or legacy paid orders still unfulfilled.")
    ready_to_dispatch: int = Field(ge=0, description="Paid processing orders eligible for dispatch, including packaged supplier orders.")
    inspection_holds: int = Field(ge=0, description="Paid supplier orders held for inspection.")
    refund_follow_up: int = Field(ge=0, description="Requested, failed, manual and review refund cases.")
    available_units: int = Field(ge=0, description="Sellable owned units across active products and categories after live holds.")
    out_of_stock_products: int = Field(ge=0, description="Active owned products in active categories with no available units.")
    payment_reviews: int = Field(ge=0, description="Current payment_review orders, independent of period.")
    low_stock_products: int = Field(ge=0, description="Active owned-stock products in active categories with one to five units available after live holds.")


class AdminOverview(StrictBody):
    period: OverviewPeriod
    start_date: date = Field(description="Inclusive Africa/Lagos date.")
    end_date: date = Field(description="Inclusive Africa/Lagos date; today's results are partial.")
    timezone: Literal["Africa/Lagos"] = "Africa/Lagos"
    generated_at: datetime
    currency: Literal["NGN"] = "NGN"
    payment_environment: Literal["sandbox"] = "sandbox"
    metrics: OverviewMetrics
    trend: list[OverviewDay] = Field(max_length=90)
    top_products: list[OverviewProduct] = Field(max_length=5)
    recent_orders: list[OverviewOrder] = Field(max_length=5)
    attention: OverviewAttention
