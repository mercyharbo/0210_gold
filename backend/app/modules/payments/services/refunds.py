from sqlalchemy import select

from app.core.errors import AppError
from app.integrations import bachs_refunds as provider
from app.modules.orders.services.commerce_common import reject
from app.modules.payments.models.payments import PaymentAudit
from app.modules.payments.models.refunds import Refund
from app.modules.payments.services.refund_records import apply, locked, matches, record, result


async def original(session, order):
    payments = (await session.scalars(select(PaymentAudit).where(
        PaymentAudit.order_id == order.id, PaymentAudit.charge_id.is_not(None)))).all()
    if (order.status != "paid" or order.fulfilment_status != "unfulfilled" or len(payments) != 1
            or payments[0].kind != "payment_received" or payments[0].amount != order.total
            or payments[0].currency != order.currency or order.currency != "NGN"):
        reject("REFUND_PAYMENT_MISMATCH", "The original payment could not be verified.")
    return payments[0].charge_id


def eligible(payment, charge, total):
    if (payment.get("payment_id") != charge or payment.get("currency") != "NGN"
            or not matches(payment.get("amount"), total)
            or not matches(payment.get("amount_paid") or payment.get("amount"), total)):
        reject("REFUND_PAYMENT_MISMATCH", "The original payment could not be verified.")
    method = payment.get("payment_method")
    if method in ("NGN_BANK_TRANSFER", "BANK_TRANSFER"):
        return "manual"
    if (payment.get("status") != "succeeded" or payment.get("is_refundable") is not True
            or method not in ("NGN_CARD", "CARD") or payment.get("settlement_currency") not in (None, "NGN")):
        return "review"
    return "eligible"


async def start(session, identifier, retry_of, actor):
    order, previous = await locked(session, identifier)
    if previous and (not retry_of or str(retry_of) != previous.id or previous.status != "failed"):
        return result(order, previous)
    if retry_of and not previous:
        reject("REFUND_RETRY_INVALID", "There is no failed attempt to retry.")
    if order.refund_status == "manual":
        return result(order, previous)
    charge = await original(session, order)
    await session.commit()
    payment = await provider.payment(charge)
    order, row = await locked(session, identifier)
    if (row and (not previous or row.id != previous.id or row.status != "failed")) or order.refund_status == "manual":
        return result(order, row)
    if charge != await original(session, order):
        reject("REFUND_PAYMENT_MISMATCH", "The original payment could not be verified.")
    eligibility = eligible(payment, charge, order.total)
    if eligibility != "eligible":
        if order.refund_status != eligibility:
            await record(session, order, None, eligibility, actor)
        response = result(order, row)
        await session.commit()
        return response
    row = Refund(order_id=identifier, charge_id=charge, actor_id=actor, amount=order.total, currency="NGN",
                 sequence=previous.sequence + 1 if previous else 1)
    session.add(row)
    await record(session, order, row, "submitting", actor)
    reference = row.id
    # Only the transaction that created this attempt may send it. Never resend an uncertain POST.
    await session.commit()
    try:
        data = await provider.submit(charge, reference)
    except AppError:
        data = {}
    response = await apply(session, identifier, reference, data, actor)
    await session.commit()
    return response


async def reconcile(session, identifier, supplied, actor):
    order, row = await locked(session, identifier)
    if not row or not (row.provider_id or supplied):
        reject("REFUND_ID_REQUIRED", "A saved attempt and Bachs refund ID are required.")
    if supplied and row.provider_id and row.provider_id != supplied:
        reject("REFUND_MISMATCH", "The provider refund does not match this attempt.")
    if row.status in ("failed", "confirmed"):
        return result(order, row)
    provider_id, reference = row.provider_id or supplied, row.id
    await session.commit()
    data = await provider.retrieve(provider_id)
    response = await apply(session, identifier, reference, data, actor, expected_id=provider_id)
    await session.commit()
    return response


async def webhook(session, event):
    data = event.data
    if not data.refund_id or not data.charge_id or not data.reference:
        reject("INVALID_REFUND_EVENT", "Refund event identifiers are required.", 400)
    row = await session.get(Refund, data.reference)
    if not row or row.charge_id != data.charge_id:
        return "unmatched_refund"
    # Refund events omit currency. Retrieve the authoritative resource, even for signed events.
    evidence = await provider.retrieve(data.refund_id)
    response = await apply(session, row.order_id, row.id, evidence, event=event.id, expected_id=data.refund_id)
    return f"refund_{response.status}"
