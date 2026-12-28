"""Bounded seller lookup using the public catalogue's options, images and selling prices."""
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.catalog.models.catalog import Category, Product
from app.modules.catalog.models.variant import Variant
from app.modules.catalog.schemas.catalog import ProductData
from app.modules.catalog.services.catalog_page import product_data
from app.modules.customers.services.account import page_rows
from app.modules.inventory.schemas.sale_products import SaleProduct, SaleProductFilters, SaleProductPage
from app.modules.orders.models.commerce import Reservation
from app.modules.orders.services.commerce_common import now


def product_choices(filters: SaleProductFilters):
    query = select(Product).join(Category).where(Product.status == "active", Category.is_active.is_(True))
    if filters.product_id:
        query = query.where(Product.id == str(filters.product_id))
    term = filters.q.strip()
    if term:
        variant_match = select(Variant.id).where(
            Variant.product_id == Product.id, Variant.is_active.is_(True), Variant.sku.icontains(term, autoescape=True),
        ).exists()
        query = query.where(or_(
            Product.name.icontains(term, autoescape=True), Product.sku.icontains(term, autoescape=True), variant_match,
        ))
    return query.order_by(func.lower(Product.name), Product.id)


async def shared_holds(session, products):
    ids = [row.id for row in products if row.availability_mode == "owned_stock"
           and not row.uses_gold_options and not row.variant_revision]
    if not ids:
        return {}
    query = select(Reservation.product_id, func.sum(Reservation.quantity)).where(
        Reservation.product_id.in_(ids), Reservation.availability_mode == "owned_stock",
        Reservation.status == "held", Reservation.expires_at > now(),
    ).group_by(Reservation.product_id)
    return dict((await session.execute(query)).all())


def sale_product(item: ProductData, held: int) -> SaleProduct:
    data = item.model_dump()
    if item.availability_mode == "supplier":
        # Physical counters from a previous sourcing mode must not imply supplier quantities.
        data["stock"] = 0
        for row in data["gold_options"] + data["variants"]:
            row.update(stock=0, available_stock=0)
        available = None
    elif item.uses_gold_options:
        available = sum(row.available_stock for row in item.gold_options)
    elif item.variant_revision:
        available = sum(row.available_stock for row in item.variants)
    else:
        available = max(0, item.stock - held)
    return SaleProduct(**data, available_stock=available)


async def sale_products(session: AsyncSession, filters: SaleProductFilters) -> SaleProductPage:
    rows, meta = await page_rows(session, product_choices(filters), filters.page, filters.page_size)
    if not rows:
        return SaleProductPage(items=[], **meta)
    products = await product_data(session, rows, public=True)
    holds = await shared_holds(session, products)
    return SaleProductPage(items=[sale_product(row, holds.get(row.id, 0)) for row in products], **meta)
