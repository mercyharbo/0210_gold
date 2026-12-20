from sqlalchemy import func, select, update
from collections import defaultdict
from app.modules.catalog.models.catalog import Product, GoldOption
from app.modules.orders.models.commerce import Reservation
from app.modules.inventory.services.movements import log
from app.modules.orders.services.commerce_common import now, reject


async def lock_products(session, identifiers):
    return {item.id: item for item in (await session.scalars(select(Product).where(
        Product.id.in_(identifiers)).order_by(Product.id).with_for_update().execution_options(populate_existing=True))).all()}


async def held_quantity(session, product_id):
    return await session.scalar(select(func.coalesce(func.sum(Reservation.quantity), 0)).where(
        Reservation.product_id == product_id, Reservation.status == "held", Reservation.expires_at > now()))


async def release_expired(session, product_ids):
    await session.execute(update(Reservation).where(Reservation.product_id.in_(product_ids),
        Reservation.status == "held", Reservation.expires_at <= now()).values(status="released"))


async def reserve(session, order, quantities, products):
    await release_expired(session, products)
    for product_id, quantity in quantities.items():
        option_id = product_id[1] if isinstance(product_id, tuple) else None
        identifier = product_id[0] if option_id else product_id
        option = await session.get(GoldOption, option_id) if option_id else None
        held = await session.scalar(select(func.coalesce(func.sum(Reservation.quantity), 0)).where(
            Reservation.gold_option_id == option_id, Reservation.status == "held", Reservation.expires_at > now())) if option_id else await held_quantity(session, identifier)
        stock = option.stock if option else products[identifier].stock
        if option_id and (not option or not option.is_active or option.product_id != identifier):
            reject("GOLD_OPTION_UNAVAILABLE", "The selected weight is no longer available.")
        supplier = products[identifier].availability_mode == "supplier"
        if supplier and not products[identifier].supplier_available:
            reject("SUPPLIER_UNAVAILABLE", "This selection is currently unavailable.")
        if not supplier and quantity > stock - held:
            reject("INSUFFICIENT_STOCK", "Some items no longer have enough stock. Request a new quote.")
        session.add(Reservation(order_id=order.id, availability_mode="supplier" if supplier else "owned_stock", product_id=identifier, gold_option_id=option_id, quantity=quantity,
                                status="held", expires_at=order.expires_at))


async def lock_order_inventory(session, order_id):
    identifiers = list((await session.scalars(select(Reservation.product_id).where(
        Reservation.order_id == order_id, Reservation.product_id.is_not(None)))).all())
    return await lock_products(session, identifiers)


async def release_order(session, order_id):
    await session.execute(update(Reservation).where(Reservation.order_id == order_id,
        Reservation.status == "held").values(status="released"))


async def consume_order(session, order, products):
    rows = (await session.scalars(select(Reservation).where(Reservation.order_id == order.id)
                                  .with_for_update().execution_options(populate_existing=True))).all()
    option_ids = sorted({row.gold_option_id for row in rows if row.gold_option_id})
    options = {row.id: row for row in (await session.scalars(select(GoldOption).where(
        GoldOption.id.in_(option_ids)).order_by(GoldOption.id).with_for_update().execution_options(populate_existing=True))).all()} if option_ids else {}
    totals = defaultdict(int)
    for row in rows:
        if row.availability_mode == "owned_stock":
            totals[row.product_id] += row.quantity
    if not rows or order.status != "awaiting_payment" or order.expires_at <= now() or any(
        row.status != "held" or row.expires_at <= now() or row.product_id not in products or
        (row.availability_mode == "owned_stock" and products[row.product_id].stock < row.quantity) or (row.gold_option_id and (
            row.gold_option_id not in options or options[row.gold_option_id].product_id != row.product_id or
            not options[row.gold_option_id].is_active or (row.availability_mode == "owned_stock" and options[row.gold_option_id].stock < row.quantity))) for row in rows
    ):
        return False
    if any(identifier not in products or quantity > products[identifier].stock for identifier, quantity in totals.items()):
        return False
    for row in rows:
        if row.availability_mode == "owned_stock":
            product = products[row.product_id]
            before = product.stock
            product.stock -= row.quantity
            if row.gold_option_id:
                options[row.gold_option_id].stock -= row.quantity
            await log(session, product, before, "website", "Verified website payment.",
                      gold_option_id=row.gold_option_id, order_id=order.id)
        row.status = "consumed"
    return True
