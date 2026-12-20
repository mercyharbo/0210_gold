"""Preserve omitted sourcing fields and protect pending payment reservations."""
from app.modules.inventory.services.inventory import held_quantity
from app.modules.orders.services.commerce_common import reject


async def preserve_availability(session, body, product):
    if product is None:
        return
    for field in ("availability_mode", "supplier_available"):
        if field not in body.model_fields_set:
            setattr(body, field, getattr(product, field))
    if body.availability_mode != product.availability_mode and await held_quantity(session, product.id):
        reject("STOCK_RESERVED", "Wait for pending payment holds before changing the sourcing mode.", 409, "availability_mode")
