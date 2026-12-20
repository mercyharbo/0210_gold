"""Only fixed transactional copy can enter the queue. No customer or staff notes."""
from sqlalchemy.dialects.postgresql import insert

from app.core.config import get_settings
from app.modules.notifications.models import OrderEmail
from app.modules.orders.services.commerce_common import now

CUSTOMER = {
    "paid": ("Payment received", "We’ve confirmed payment for your order."),
    "accepted": ("Order accepted", "We’ve accepted your order and will prepare it for delivery."),
    "declined": ("Order update", "We couldn’t fulfil your order. A full refund has been requested."),
    "processing": ("Order in progress", "We’re preparing your order."),
    "packaged": ("Order packaged", "Your order has been packaged and is awaiting dispatch."),
    "shipped": ("Order dispatched", "Your order is on its way."),
    "delivered": ("Order delivered", "Your order has been marked as delivered. Thank you for choosing 0210 Gold."),
    "refund_processing": ("Refund in progress", "Your full refund is being processed."),
    "refund_confirmed": ("Refund sent", "Bachs has sent your full refund. Your bank may take time to post it."),
}
STAFF = {
    "admin_paid": ("New paid order", "Review this paid order and confirm availability."),
    "admin_payment_review": ("Payment review", "An order payment requires administrator review."),
    "admin_declined": ("Refund requested", "An order was declined. Review the refund request."),
    "admin_refund_manual": ("Manual follow-up", "A refund requires independent repayment verification."),
    "admin_refund_failed": ("Refund failed", "A refund attempt failed. Review the order."),
    "admin_refund_review": ("Refund review", "Check the refund status before taking further action."),
    "admin_on_hold": ("Inspection on hold", "Review this order before dispatch."),
}


async def enqueue(session, order, event):
    if not get_settings().order_email_enabled:
        return
    if event not in CUSTOMER and event not in STAFF:
        raise ValueError("Unknown order event.")
    timestamp = now()
    await session.execute(insert(OrderEmail).values(order_id=order.id, event=event,
        created_at=timestamp, due_at=timestamp).on_conflict_do_nothing(index_elements=["order_id", "event"]))


def relevant(order, event):
    if event == "admin_payment_review":
        return order.status == "payment_review"
    if event == "admin_paid":
        return order.status == "paid" and order.acceptance_status == "pending"
    if event == "admin_declined":
        return order.refund_status == "requested"
    if event.startswith("admin_refund_"):
        return order.refund_status == event.removeprefix("admin_refund_")
    if event == "admin_on_hold":
        return order.procurement_status == "on_hold"
    if event == "refund_processing":
        return order.refund_status == "processing"
    if event == "refund_confirmed":
        return order.refund_status == "confirmed"
    if event == "declined":
        return order.acceptance_status == "declined" and order.refund_status != "confirmed"
    if order.status != "paid":
        return False
    if event == "paid":
        return not order.refund_status
    if event == "accepted":
        return order.acceptance_status == "accepted" and order.fulfilment_status == "unfulfilled"
    if event == "packaged":
        return order.procurement_status == "packaged" and order.fulfilment_status in ("processing", "unfulfilled")
    return order.fulfilment_status == event and not (event == "processing" and order.procurement_status == "packaged")


def message(order, event, settings):
    if event in STAFF:
        recipient = settings.order_email_admin
        subject, body = STAFF[event]
    else:
        recipient = order.customer_email
        subject, body = CUSTOMER[event]
    return {"from": settings.order_email_from, "to": [recipient], "subject": f"0210 Gold | {subject}",
            "text": f"{body}\n\nOrder reference: {order.id}\n\n0210 Gold"}
