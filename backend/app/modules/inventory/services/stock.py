from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.catalog.models.catalog import Category
from app.modules.inventory.schemas.stock import (
    InventoryFilters, InventoryItem, InventoryOption, InventoryPage, InventorySummary,
)
from app.modules.inventory.services.stock_queries import snapshot_query
from app.modules.orders.services.commerce_common import now


def selection(row) -> InventoryOption:
    owned = row.availability_mode == "owned_stock"
    return InventoryOption(
        id=row.gold_id or row.variant_id, sku=row.variant_sku, size=row.size or None, color=row.color or None,
        karat=row.karat, weight_grams=row.weight_grams, max_weight_grams=row.max_weight_grams,
        physical=row.option_stock if owned else None, reserved=row.option_reserved if owned else None,
        available=max(0, row.option_stock - row.option_reserved) if owned else None,
    )


async def inventory_stock(session: AsyncSession, filters: InventoryFilters) -> InventoryPage:
    instant = now()
    rows = (await session.execute(snapshot_query(filters, instant))).mappings().all()
    totals = rows[0]
    items: dict[str, InventoryItem] = {}
    for row in rows:
        if row.id is None:
            continue
        if row.id not in items:
            items[row.id] = InventoryItem(
                id=row.id, name=row.name, sku=row.sku, status=row.status,
                category=dict(name=row.category_name, slug=row.category_slug),
                availability_mode=row.availability_mode, availability=row.availability,
                physical=row.physical, reserved=row.reserved, available=row.available, options=[],
            )
        if row.gold_id or row.variant_id:
            items[row.id].options.append(selection(row))

    categories = select(Category.name, Category.slug).order_by(func.lower(Category.name), Category.slug)
    return InventoryPage(
        as_of=instant, total=totals.total, page=filters.page, page_size=filters.page_size,
        items=list(items.values()), categories=(await session.execute(categories)).mappings().all(),
        summary=InventorySummary(
            physical=totals.total_physical, reserved=totals.total_reserved, available=totals.total_available,
            supplier_products=totals.supplier_products, low_stock_products=totals.low_stock_products,
            out_of_stock_products=totals.out_of_stock_products,
        ),
    )
