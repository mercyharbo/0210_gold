"""Check counts while the catalogue write holds the parent product lock."""
from sqlalchemy import select

from app.modules.catalog.models.catalog import GoldOption
from app.modules.catalog.models.variant import Variant
from app.modules.orders.services.commerce_common import reject


async def preserve_stock(session, product, body, held):
    if product.uses_gold_options and not body.uses_gold_options:
        if product.status != "draft" or body.is_gold_karat_priced:
            reject("GOLD_MODE_LOCKED", "Save this gold product as a draft before switching to configured pricing.",
                   409, "uses_gold_options")
        if held:
            reject("STOCK_RESERVED", "Wait for pending order holds to clear before switching to configured pricing.",
                   409, "uses_gold_options")
    if body.expected_stock is not None and product.stock != body.expected_stock:
        reject("STOCK_CHANGED", "Reload the current stock before saving this product.", 409, "expected_stock")
    if product.stock != body.stock:
        reject("STOCK_CHANGED", "Use Inventory to adjust stock, then reload this product.", 409, "stock")
    if not product.stock:
        return
    for model, field in ((Variant, "variants"), (GoldOption, "gold_options")):
        choices = getattr(body, field)
        if not choices and not (product.variant_revision if model is Variant else product.uses_gold_options):
            continue
        rows = await session.execute(select(model.id, model.stock).where(
            model.product_id == product.id, model.is_active.is_(True), model.stock > 0))
        saved = dict(rows.all())
        submitted = {str(row.id): row.stock for row in choices if row.stock}
        if saved != submitted:
            reject("STOCK_CHANGED", "Keep stocked options unchanged. Adjust their counts in Inventory first.",
                   409, field)
