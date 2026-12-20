from sqlalchemy import select

from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption, Product, ProductOption
from app.modules.orders.services.commerce_common import advisory
from app.modules.pricing.models.gold import GoldPurity


async def set_purity(session, karat, body):
    await advisory(session, "catalog:gold-pricing")
    if not body.is_active:
        legacy = select(Product.id).join(ProductOption, ProductOption.product_id == Product.id).where(
            Product.status == "active", Product.is_gold_karat_priced.is_(True),
            ProductOption.kind == "gold_karats", ProductOption.value == karat).limit(1)
        options = select(Product.id).join(GoldOption, GoldOption.product_id == Product.id).where(
            Product.status == "active", Product.uses_gold_options.is_(True), GoldOption.is_active.is_(True),
            GoldOption.karat == karat).limit(1)
        if await session.scalar(legacy) or await session.scalar(options):
            raise AppError(code="PURITY_IN_USE", message="Unpublish or update active products before disabling this purity.", status_code=409)
    row = await session.get(GoldPurity, karat)
    row = row or GoldPurity(karat=karat)
    row.is_active = body.is_active
    session.add(row)
    await session.commit()
    return {"karat": karat, "is_active": row.is_active}
