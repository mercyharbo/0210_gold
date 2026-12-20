from datetime import datetime
from typing import Literal
from pydantic import Field
from app.modules.orders.schemas.acceptance import AcceptanceData, AcceptanceStatus
from app.modules.payments.schemas.refunds import RefundStatus
from app.modules.fulfilment.schemas.procurement import Stage
from app.modules.checkout.schemas.checkout import Naira, LineData, ShippingBody, StrictBody
from app.modules.fulfilment.schemas.operations import AdminTransitionData, FulfilmentStatus, TransitionData

OrderStatus = Literal["awaiting_payment", "paid", "cancelled", "expired", "payment_review"]


class AttemptData(StrictBody):
    id: str
    status: Literal["initiating", "pending", "unknown", "succeeded", "failed", "expired"]
    checkout_id: str | None
    checkout_url: str | None = Field(description="Bachs hosted URL; null until session creation is confirmed.")
    expires_at: datetime


class AuditData(StrictBody):
    id: str
    kind: str
    amount: Naira | None
    currency: str | None
    charge_id: str | None
    actor_id: str | None
    created_at: datetime


class OrderData(StrictBody):
    refund_status: RefundStatus | None = Field(None, description="Declined orders only. Confirmed means Bachs sent the full refund. Customer bank posting may follow.")
    acceptance_status: AcceptanceStatus = Field("not_required", description="Merchant decision independent of verified payment and delivery. not_required is reserved for pre-migration orders; all new orders start pending.")
    refund_required: bool = Field(False, description="True until a declined order has a confirmed full refund.")
    checkout_type: Literal["guest", "signed_in"] = "signed_in"
    id: str
    status: OrderStatus
    review_reason: str | None
    items: list[LineData]
    shipping: ShippingBody
    subtotal: Naira
    delivery: Naira
    total: Naira
    currency: Literal["NGN"]
    expires_at: datetime
    created_at: datetime
    payment_attempts: list[AttemptData]
    fulfilment_status: FulfilmentStatus
    carrier: str | None
    tracking_reference: str | None
    fulfilment_history: list[TransitionData]


class AdminOrderItem(LineData):
    image_url: str | None = Field(None, description="Current catalog thumbnail URL, not a purchase-time snapshot. Null for missing products or images.")
    image_alt: str | None = Field(None, description="Current thumbnail alternative text; null when unavailable.")


class AdminOrderData(OrderData):
    procurement_status: Stage | None = Field(None, description="Internal supplier progress. Null if no workflow applies. Packaging is required before supplier dispatch to the customer.")
    acceptance: AcceptanceData | None = Field(None, description="Private actor, supplier note and decision timestamp; null before decision or for legacy orders.")
    items: list[AdminOrderItem]
    fulfilment_history: list[AdminTransitionData]
    customer_id: str | None
    customer_email: str
    audit: list[AuditData]


class AdminOrderPage(StrictBody):
    items: list[AdminOrderData]
    total: int
    page: int
    page_size: int


class WebhookResult(StrictBody):
    received: bool = True
    outcome: str = Field(description="applied, duplicate, ignored, or a recorded review reason.")
