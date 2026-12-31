from decimal import Decimal
import re

from sqlalchemy import select

from app.modules.notifications.services.notifications import admins, emit
from app.modules.notifications.services.order_email import enqueue
from app.modules.orders.models.commerce import Order
from app.modules.orders.services.commerce_common import reject
from app.modules.payments.models.payments import PaymentAudit
from app.modules.payments.models.refunds import Refund
from app.modules.payments.schemas.refunds import RefundData


def matches(value, expected):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]{1,18}(?:\.[0-9]{1,30})?", value):
        return False
    return Decimal(value) == expected


async def locked(session, identifier):
    order = await session.scalar(select(Order).where(Order.id == identifier).with_for_update()
                                 .execution_options(populate_existing=True))
    if not order:
        reject("ORDER_NOT_FOUND", "Order was not found.", 404)
    if order.acceptance_status != "declined" or not order.refund_status:
        reject("REFUND_NOT_REQUIRED", "This order has no declined-order refund case.")
    row = await session.scalar(select(Refund).where(Refund.order_id == identifier)
                               .order_by(Refund.sequence.desc()).limit(1)
                               .execution_options(populate_existing=True))
    return order, row


def result(order, row):
    return RefundData(order_id=order.id, status=order.refund_status, amount=order.total,
                      currency=order.currency, attempt_id=row.id if row else None,
                      provider_id=row.provider_id if row else None,
                      updated_at=row.updated_at if row else order.updated_at)


async def record(session, order, row, status, actor=None, event=None):
    order.refund_status = status
    if row:
        row.status = status
    session.add(PaymentAudit(order_id=order.id, kind=f"refund_{status}", amount=order.total,
                             currency=order.currency, actor_id=actor, event_id=event))
    if status in ("processing", "confirmed"):
        await enqueue(session, order, f"refund_{status}")
    elif status in ("failed", "manual", "review"):
        await enqueue(session, order, f"admin_refund_{status}")
        await admins(session, f"order:{order.id}:refund:{status}:{row.sequence if row else 0}", "refund",
                     "A refund requires administrator follow-up.", order.id)
    if status == "processing" and order.customer_id:
        await emit(session, order.customer_id, f"order:{order.id}:refund:processing", "refund",
                   "Your refund is being processed.", order.id)
    if status == "confirmed" and order.customer_id:
        await emit(session, order.customer_id, f"order:{order.id}:refund", "refund",
                   "Bachs has sent your full refund. Your bank may take time to post it.", order.id)
    await session.flush()
    await session.refresh(row or order)


async def apply(session, identifier, reference, data, actor=None, event=None, expected_id=None):
    order, row = await locked(session, identifier)
    if not row or row.id != reference or row.status in ("confirmed", "failed"):
        return result(order, row)
    if not expected_id and row.provider_id:
        return result(order, row)
    provider_id = data.get("refund_id")
    valid = (isinstance(provider_id, str) and re.fullmatch(r"rfnd_[A-Za-z0-9_-]{1,195}", provider_id)
             and (not expected_id or expected_id == provider_id)
             and (not row.provider_id or row.provider_id == provider_id)
             and data.get("reference") == reference and data.get("charge_id") == row.charge_id)
    if not valid and expected_id:
        reject("REFUND_MISMATCH", "The provider refund does not match this attempt.")
    if valid:
        row.provider_id = provider_id
    status = "review"
    if (valid and data.get("currency") == row.currency == order.currency == "NGN"
            and matches(data.get("requested_amount"), row.amount) and row.amount == order.total
            and order.status == "paid"):
        if data.get("status") == "processing":
            status = "processing"
        elif data.get("status") == "failed" and (
                data.get("refunded_amount") is None or matches(data["refunded_amount"], 0)):
            status = "failed"
        elif (data.get("status") == "success" and data.get("fee_bearer") == "org"
              and matches(data.get("refunded_amount"), row.amount)):
            status = "confirmed"
    if row.status != status:
        await record(session, order, row, status, actor, event)
    else:
        await session.flush()
        await session.refresh(row)
    return result(order, row)
