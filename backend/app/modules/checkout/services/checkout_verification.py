from datetime import timedelta

from app.modules.payments.models.payments import PaymentAttempt
from app.modules.orders.services.commerce_common import now, owned_order, reject
from app.modules.payments.services.reconciliation import reconcile
from app.modules.orders.services.orders import order_data
from sqlalchemy import select


async def verify_owned_payment(session, identifier, owner):
    order = await owned_order(session, identifier, owner, lock=True)
    if order.status in ("paid", "cancelled", "expired"):
        return await order_data(session, order)
    if order.last_verification_at and order.last_verification_at > now() - timedelta(seconds=10):
        reject("PAYMENT_CHECK_RATE_LIMITED", "Please wait ten seconds before checking payment again.", 429)
    attempt = await session.scalar(select(PaymentAttempt).where(PaymentAttempt.order_id == order.id)
        .order_by(PaymentAttempt.created_at.desc()).limit(1))
    if not attempt:
        reject("PAYMENT_NOT_FOUND", "No payment was found for this order.", 404)
    order.last_verification_at = now()
    await session.commit()
    return await reconcile(session, attempt.id, owner.customer_id, admin=False)
