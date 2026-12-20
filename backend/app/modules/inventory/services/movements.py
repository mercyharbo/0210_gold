from sqlalchemy import func, select

from app.modules.catalog.models.catalog import GoldOption
from app.modules.inventory.models.ledger import Movement
from app.modules.orders.models.commerce import Reservation, new_id
from app.modules.orders.services.commerce_common import now, reject


async def log(session, product, before, kind, reason, **fields):
    entry = Movement(id=new_id(), product_id=product.id, kind=kind, reason=reason,
                     stock_before=before, stock_after=product.stock, **fields)
    session.add(entry)
    if product.availability_mode == "owned_stock" and before > product.stock and (
            product.stock == 0 or before > 5 >= product.stock):
        from app.modules.notifications.services.notifications import admins
        message = "A product is now out of stock." if not product.stock else "A product has five or fewer pieces left."
        await admins(session, f"stock:{entry.id}", "low_stock", message, product.id)
    return entry


async def option_for(session, product, option_id):
    if bool(option_id) != product.uses_gold_options:
        reject("INVALID_STOCK_OPTION", "Select the current stock option for this product.", 422, "gold_option_id")
    if option_id:
        option = await session.scalar(select(GoldOption).where(GoldOption.id == str(option_id),
            GoldOption.product_id == product.id, GoldOption.is_active.is_(True))
            .with_for_update().execution_options(populate_existing=True))
        if not option:
            reject("INVALID_STOCK_OPTION", "This stock option is unavailable.", 422, "gold_option_id")
        return option


async def change_stock(session, product, option, change):
    if product.availability_mode != "owned_stock":
        reject("STOCK_SOURCE_CHANGED", "Physical movements require an owned-stock product.")
    if product.stock + change > 2147483647 or (option and option.stock + change > 2147483647):
        reject("STOCK_OVERFLOW", "This change exceeds the supported piece count.")
    if change < 0:
        live = select(func.coalesce(func.sum(Reservation.quantity), 0)).where(
            Reservation.product_id == product.id, Reservation.availability_mode == "owned_stock",
            Reservation.status == "held", Reservation.expires_at > now())
        if product.stock + change < await session.scalar(live) or (
                option and option.stock + change < await session.scalar(live.where(Reservation.gold_option_id == option.id))):
            reject("INSUFFICIENT_STOCK", "There are not enough unreserved pieces for this change.")
    product.stock += change
    if option:
        option.stock += change
