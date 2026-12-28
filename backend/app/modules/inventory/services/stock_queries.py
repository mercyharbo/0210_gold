"""Calculate totals before pagination and join option detail only for the selected page."""
from sqlalchemy import and_, case, func, or_, select, true

from app.modules.catalog.models.catalog import Category, GoldOption, Product
from app.modules.catalog.models.variant import Variant
from app.modules.orders.models.commerce import Reservation


def live_holds(instant):
    keys = (Reservation.product_id, Reservation.gold_option_id, Reservation.variant_id)
    return select(*keys, func.sum(Reservation.quantity).label("held")).where(
        Reservation.availability_mode == "owned_stock",
        Reservation.status == "held",
        Reservation.expires_at > instant,
    ).group_by(*keys).cte("live_holds")


def matching_products(filters, holds):
    totals = select(holds.product_id, func.sum(holds.held).label("held")).group_by(holds.product_id).subquery()
    owned = Product.availability_mode == "owned_stock"
    reserved = func.coalesce(totals.c.held, 0)
    remaining = Product.stock - reserved
    availability = case(
        (and_(~owned, Product.supplier_available), "supplier_available"),
        (~owned, "supplier_unavailable"),
        (remaining <= 0, "out_of_stock"),
        (remaining <= 5, "low_stock"),
        else_="in_stock",
    )
    # Product.stock already includes all active options. Never sum it with option stock.
    query = select(
        Product.id, Product.name, Product.sku, Product.status, Product.availability_mode,
        Product.uses_gold_options, Product.variant_revision,
        Category.name.label("category_name"), Category.slug.label("category_slug"),
        case((owned, Product.stock)).label("physical"),
        case((owned, reserved)).label("reserved"),
        case((owned, case((remaining > 0, remaining), else_=0))).label("available"),
        availability.label("availability"),
    ).select_from(Product).join(Category).outerjoin(totals, totals.c.product_id == Product.id)

    term = filters.q.strip()
    if term:
        variant = select(Variant.id).where(
            Variant.product_id == Product.id, Variant.is_active.is_(True), Variant.sku.icontains(term, autoescape=True),
        ).exists()
        query = query.where(or_(
            Product.name.icontains(term, autoescape=True), Product.sku.icontains(term, autoescape=True), variant,
        ))
    if filters.category:
        query = query.where(Category.slug == filters.category)
    if filters.availability_mode:
        query = query.where(Product.availability_mode == filters.availability_mode)
    if filters.availability:
        query = query.where(availability == filters.availability)
    return query.cte("matching_products")


def summary_query(products):
    return select(
        func.count().label("total"),
        func.coalesce(func.sum(products.physical), 0).label("total_physical"),
        func.coalesce(func.sum(products.reserved), 0).label("total_reserved"),
        func.coalesce(func.sum(products.available), 0).label("total_available"),
        func.count().filter(products.availability_mode == "supplier").label("supplier_products"),
        func.count().filter(products.availability == "low_stock").label("low_stock_products"),
        func.count().filter(products.availability == "out_of_stock").label("out_of_stock_products"),
    ).subquery()


def snapshot_query(filters, instant):
    holds = live_holds(instant)
    products = matching_products(filters, holds.c)
    summary = summary_query(products.c)
    page = select(products).order_by(func.lower(products.c.name), products.c.id).limit(
        filters.page_size
    ).offset((filters.page - 1) * filters.page_size).subquery()

    # Even an empty or out-of-range page returns the filtered summary. All numbers
    # use one database statement so concurrent checkouts cannot split the snapshot.
    return select(
        summary, page, GoldOption.id.label("gold_id"), GoldOption.karat,
        GoldOption.weight_grams, GoldOption.max_weight_grams,
        Variant.id.label("variant_id"), Variant.sku.label("variant_sku"), Variant.size, Variant.color,
        func.coalesce(GoldOption.stock, Variant.stock).label("option_stock"),
        func.coalesce(holds.c.held, 0).label("option_reserved"),
    ).select_from(summary).outerjoin(page, true()).outerjoin(GoldOption, and_(
        page.c.uses_gold_options, GoldOption.product_id == page.c.id, GoldOption.is_active,
    )).outerjoin(Variant, and_(
        ~page.c.uses_gold_options, page.c.variant_revision > 0, Variant.product_id == page.c.id, Variant.is_active,
    )).outerjoin(holds, and_(
        holds.c.product_id == page.c.id,
        or_(holds.c.gold_option_id == GoldOption.id, holds.c.variant_id == Variant.id),
    )).order_by(func.lower(page.c.name), page.c.id, GoldOption.karat, GoldOption.weight_grams, Variant.sku)
