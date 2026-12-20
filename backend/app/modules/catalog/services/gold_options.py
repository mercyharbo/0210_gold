from types import SimpleNamespace
from sqlalchemy import func, select
from app.modules.catalog.models.catalog import GoldOption, Product
from app.modules.orders.models.commerce import Reservation
from app.modules.orders.services.commerce_common import now, reject


async def read_options(session, product_ids):
    holds = select(Reservation.gold_option_id, func.sum(Reservation.quantity).label("quantity")).where(
        Reservation.status == "held", Reservation.availability_mode == "owned_stock",
        Reservation.expires_at > now(), Reservation.gold_option_id.is_not(None)
    ).group_by(Reservation.gold_option_id).subquery()
    rows = (await session.execute(select(
        GoldOption, func.coalesce(holds.c.quantity, 0), Product.availability_mode, Product.supplier_available
    ).join(Product, Product.id == GoldOption.product_id).outerjoin(
        holds, holds.c.gold_option_id == GoldOption.id).where(
        GoldOption.product_id.in_(product_ids), GoldOption.is_active.is_(True)
    ).order_by(GoldOption.karat, GoldOption.weight_grams, GoldOption.id))).all() if product_ids else []
    return [SimpleNamespace(id=row.id, product_id=row.product_id, karat=row.karat, weight_grams=row.weight_grams,
        max_weight_grams=row.max_weight_grams, stock=row.stock, available_stock=max(0, row.stock - held),
        supplier_available=mode == "supplier" and available) for row, held, mode, available in rows]


async def save_options(session, product, body, previous_mode=False, allow_fixed=False):
    rows = list((await session.scalars(select(GoldOption).where(GoldOption.product_id == product.id)
        .order_by(GoldOption.id).with_for_update())).all())
    holds = (await session.execute(select(Reservation.gold_option_id, func.sum(Reservation.quantity)).where(
        Reservation.product_id == product.id, Reservation.status == "held", Reservation.expires_at > now()
    ).group_by(Reservation.gold_option_id))).all()
    held = dict(holds)
    if previous_mode and not body.uses_gold_options:
        if not allow_fixed:
            reject("GOLD_MODE_LOCKED", "Save this gold product as a draft before switching to configured pricing.", 409, "uses_gold_options")
        if sum(held.values()):
            reject("STOCK_RESERVED", "Wait for pending order holds to clear before switching to configured pricing.", 409, "uses_gold_options")
        for row in rows:
            row.is_active = False
        return
    was_range = any(row.is_active and row.max_weight_grams is not None for row in rows)
    is_range = any(getattr(row, "max_weight_grams", None) is not None for row in body.gold_options)
    if was_range and not is_range:
        reject("GOLD_RANGE_LOCKED", "Range products cannot return to exact-weight stock.", 409, "gold_options")
    if was_range != is_range and sum(held.values()):
        reject("STOCK_RESERVED", "Wait for existing order holds to clear before changing weight setup.", 409, "gold_options")
    if body.uses_gold_options and not previous_mode and held.get(None, 0):
        reject("STOCK_RESERVED", "Wait for existing order holds to clear before converting this product.", 409, "gold_options")
    configured = []
    for index, option in enumerate(body.gold_options):
        row = next((row for row in rows if row.id == str(option.id)), None) if option.id else next(
            (row for row in rows if row.karat == option.karat and row.weight_grams == option.weight_grams), None)
        if option.id and (not row or row.karat != option.karat or row.weight_grams != option.weight_grams):
            reject("INVALID_GOLD_OPTION", "Existing option identity and weight cannot be changed. Add a new option instead.", 422, f"gold_options.{index}")
        if option.id and (option.expected_stock is None or option.expected_stock != row.stock):
            reject("STOCK_CHANGED", "Stock changed while this form was open. Reload the product and review its stock before saving.", 409, f"gold_options.{index}.stock")
        if row and row.is_active and not option.id:
            reject("GOLD_OPTION_CONFLICT", "This combination already exists. Reload the product before changing its stock.", 409, f"gold_options.{index}")
        if product.availability_mode == "owned_stock" and row and option.stock < held.get(row.id, 0):
            reject("STOCK_RESERVED", "Stock cannot be reduced below active holds.", 409, f"gold_options.{index}.stock")
        maximum = getattr(option, "max_weight_grams", None)
        if row and maximum != row.max_weight_grams and held.get(row.id, 0):
            reject("STOCK_RESERVED", "Wait for existing order holds to clear before changing this weight range.", 409, f"gold_options.{index}.max_weight_grams")
        if not row:
            row = GoldOption(product_id=product.id, karat=option.karat, weight_grams=option.weight_grams)
            session.add(row)
        row.stock, row.is_active, row.max_weight_grams = option.stock, True, maximum
        configured.append(row)
    for row in rows:
        if row not in configured:
            if held.get(row.id, 0):
                reject("STOCK_RESERVED", "An option with active holds cannot be removed.", 409, "gold_options")
            row.is_active = False
