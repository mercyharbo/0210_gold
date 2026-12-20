from sqlalchemy import select
from app.modules.notifications.services.notifications import admins, emit
from app.modules.notifications.services.order_email import enqueue

from app.modules.fulfilment.models.procurement import ProcurementEvent
from app.modules.fulfilment.schemas.procurement import History, ProcurementData, SupplierLine
from app.modules.orders.models.commerce import OrderItem
from app.modules.orders.services.commerce_common import owned_order, reject

NEXT = {"pending": "ordered", "ordered": "supplier_paid", "supplier_paid": "in_transit",
        "in_transit": "received", "received": "inspect", "on_hold": "inspect", "inspected": "packaged"}


def inspection_status(lines, body):
    observations = {line.position: line.pieces for line in body.lines}
    if len(observations) != len(body.lines) or set(observations) != {line.position for line in lines}:
        reject("INVALID_INSPECTION_LINES", "Include each supplier line exactly once.", 422, "lines")
    for line in lines:
        pieces = observations[line.position]
        if len(pieces) != line.quantity:
            return "on_hold"
        if line.karat and line.weight_grams is None:
            # Legacy gold orders without saved weight have no trustworthy comparison.
            return "on_hold"
        if any(not piece.design_matches or piece.karat != line.karat
               or piece.weight_grams != line.weight_grams for piece in pieces):
            return "on_hold"
    return "inspected"


async def load(session, identifier, *, lock=False):
    order = await owned_order(session, identifier, lock=lock)
    if not order.procurement_status:
        reject("PROCUREMENT_NOT_REQUIRED", "This order has no supplier workflow.")
    items = (await session.scalars(select(OrderItem).where(OrderItem.order_id == identifier)
                                   .order_by(OrderItem.position))).all()
    lines = [SupplierLine(position=item.position, name=item.snapshot["name"], quantity=item.quantity,
                          variant_id=item.snapshot.get("variant_id"), variant_sku=item.snapshot.get("variant_sku"),
                          size=item.snapshot.get("size"), color=item.snapshot.get("color"),
                          karat=item.snapshot.get("karat"), weight_grams=item.snapshot.get("weight_grams"))
             for item in items if item.snapshot.get("availability_mode") == "supplier"]
    if not lines:
        reject("PROCUREMENT_NOT_REQUIRED", "This order has no supplier workflow.")
    events = (await session.scalars(select(ProcurementEvent).where(ProcurementEvent.order_id == identifier)
                                    .order_by(ProcurementEvent.sequence))).all()
    return order, lines, events


def report(order, lines, events):
    return ProcurementData(order_id=order.id, status=order.procurement_status, lines=lines,
                           history=[History.model_validate(event, from_attributes=True) for event in events])


async def advance(session, identifier, body, key, actor):
    order, lines, events = await load(session, identifier, lock=True)
    details = body.model_dump(mode="json")
    previous = next((event for event in events if event.request_key == key), None)
    if previous:
        if previous.details != details:
            reject("IDEMPOTENCY_CONFLICT", "This key already identifies a different procurement update.")
        return report(order, lines, events)
    if (order.status != "paid" or order.acceptance_status != "accepted" or order.refund_status
            or order.fulfilment_status not in ("unfulfilled", "processing")):
        reject("PROCUREMENT_LOCKED", "Only accepted paid orders awaiting dispatch can be updated.")
    if NEXT.get(order.procurement_status) != body.action:
        reject("INVALID_PROCUREMENT_STEP", "Record the next supplier milestone in order.")
    status = inspection_status(lines, body) if body.action == "inspect" else body.action
    event = ProcurementEvent(order_id=identifier, actor_id=actor, request_key=key, sequence=len(events) + 1,
                             details=details, status=status)
    order.procurement_status = status
    session.add(event)
    if status == "packaged":
        await enqueue(session, order, "packaged")
        if order.customer_id:
            await emit(session, order.customer_id, f"order:{identifier}:packaged", "fulfilment",
                       "Your order has been packaged.", identifier)
    elif status == "on_hold":
        await enqueue(session, order, "admin_on_hold")
        await admins(session, f"order:{identifier}:hold:{event.sequence}", "order",
                     "Order inspection needs attention.", identifier)
    await session.flush()
    await session.refresh(event)
    data = report(order, lines, [*events, event])
    await session.commit()
    return data
