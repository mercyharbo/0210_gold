"""A merchant decision never confirms payment or performs a refund."""
from sqlalchemy import select
from app.modules.orders.models.commerce import Order, OrderItem
from app.modules.orders.models.acceptance import OrderAcceptance
from app.modules.orders.services.commerce_common import reject
from app.modules.notifications.services.notifications import admins, emit
from app.modules.notifications.services.order_email import enqueue
from app.modules.orders.services.orders import order_data


async def decide(session, identifier, body, actor_id):
    order = await session.scalar(select(Order).where(Order.id == identifier).with_for_update()
                                 .execution_options(populate_existing=True))
    if order is None:
        reject("ORDER_NOT_FOUND", "Order was not found.", 404)
    if order.status != "paid":
        reject("ORDER_NOT_PAID", "Only confirmed paid orders can be accepted or declined.")
    previous = await session.scalar(select(OrderAcceptance).where(OrderAcceptance.order_id == identifier))
    if previous:
        if previous.decision != body.decision or previous.note != body.note:
            reject("ACCEPTANCE_CONFLICT", "This order already has a different acceptance decision.")
        return await order_data(session, order, admin=True)
    if order.acceptance_status != "pending" or order.fulfilment_status != "unfulfilled":
        reject("ACCEPTANCE_CONFLICT", "This order is not awaiting an acceptance decision.")
    order.acceptance_status = body.decision
    if body.decision == "declined":
        order.refund_status = "requested"
        await enqueue(session, order, "admin_declined")
        await admins(session, f"order:{identifier}:declined", "refund", "A declined order requires a refund.", identifier)
    elif await session.scalar(select(OrderItem.id).where(
            OrderItem.order_id == identifier, OrderItem.snapshot["availability_mode"].as_string() == "supplier").limit(1)):
        order.procurement_status = "pending"
    session.add(OrderAcceptance(order_id=identifier, decision=body.decision, note=body.note, actor_id=actor_id))
    await enqueue(session, order, body.decision)
    if order.customer_id:
        message = ("Your order has been accepted." if body.decision == "accepted" else
                   "Your order could not be accepted. Please contact support to arrange your refund.")
        await emit(session, order.customer_id, f"order:{identifier}:acceptance", "order", message, identifier)
    await session.commit()
    return await order_data(session, order, admin=True)
