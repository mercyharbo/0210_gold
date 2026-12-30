"""SQL predicates shared by public/admin reads; filtering always precedes pagination."""
from sqlalchemy import case, func, select, and_, or_
from app.modules.catalog.models.catalog import Category, GoldRate, Product, ProductOption, GoldOption
from app.modules.orders.models.commerce import Reservation
from app.modules.catalog.models.variant import Variant
from app.modules.catalog.schemas.catalog_filters import AdminProductFilters, ProductFilters
from app.modules.orders.services.commerce_common import now
from app.modules.pricing.services.rate_reads import usable_rate


def variant_available():
    held = select(func.coalesce(func.sum(Reservation.quantity), 0)).where(
        Reservation.variant_id == Variant.id, Reservation.status == "held",
        Reservation.expires_at > now()).correlate(Variant).scalar_subquery()
    return or_(and_(Product.availability_mode == "supplier", Product.supplier_available.is_(True)),
               and_(Product.availability_mode == "owned_stock", Variant.stock > held))


def matching_variant(filters):
    query = select(Variant.id).where(Variant.product_id == Product.id, Variant.is_active.is_(True))
    if filters.size:
        query = query.where(Variant.size == filters.size)
    if filters.color:
        query = query.where(Variant.color == filters.color)
    if filters.in_stock is not None:
        query = query.where(variant_available() if filters.in_stock else ~variant_available())
    return query.correlate(Product).exists()


def matching_gold_stock(karat):
    held = select(func.coalesce(func.sum(Reservation.quantity), 0)).where(
        Reservation.gold_option_id == GoldOption.id, Reservation.status == "held",
        Reservation.availability_mode == "owned_stock", Reservation.expires_at > now()
    ).correlate(GoldOption).scalar_subquery()
    return select(GoldOption.id).where(
        GoldOption.product_id == Product.id, GoldOption.is_active.is_(True), GoldOption.karat == karat,
        or_(and_(Product.availability_mode == "supplier", Product.supplier_available.is_(True)),
            and_(Product.availability_mode == "owned_stock", GoldOption.stock > held)),
    ).correlate(Product).exists()


def display_price_expression():
    def total(weight, rate):
        return func.round(weight * rate)
    minimum_rate = select(func.min(GoldRate.rate)).join(
        ProductOption, ProductOption.value == GoldRate.karat).where(usable_rate(),
        ProductOption.product_id == Product.id, ProductOption.kind == "gold_karats").correlate(Product).scalar_subquery()
    gold_price = case((Product.gold_weight_grams != 0,
                      total(Product.gold_weight_grams, minimum_rate)), else_=None)
    held = select(func.coalesce(func.sum(Reservation.quantity), 0)).where(
        Reservation.gold_option_id == GoldOption.id, Reservation.status == "held",
        Reservation.expires_at > now()).correlate(GoldOption).scalar_subquery()
    option_price = select(func.min(total(GoldOption.weight_grams, GoldRate.rate))).select_from(GoldOption).join(
        GoldRate, GoldRate.karat == GoldOption.karat).where(usable_rate(), GoldOption.product_id == Product.id,
        GoldOption.is_active.is_(True), or_(
            Product.availability_mode == "supplier",
            and_(Product.availability_mode == "owned_stock", GoldOption.stock > held))).correlate(Product).scalar_subquery()
    variant_price = select(func.min(Variant.price)).where(
        Variant.product_id == Product.id, Variant.is_active.is_(True), variant_available()).correlate(Product).scalar_subquery()
    return case((Product.pricing_type == "price_on_request", None),
                (Product.variant_revision > 0, variant_price),
                (Product.uses_gold_options.is_(True), option_price),
                (Product.is_gold_karat_priced.is_(True), gold_price), else_=func.round(Product.price))


def available_stock_expression():
    held = select(func.coalesce(func.sum(Reservation.quantity), 0)).where(
        Reservation.product_id == Product.id, Reservation.status == "held",
        Reservation.expires_at > now()).correlate(Product).scalar_subquery()
    return case((Product.availability_mode == "supplier", case((Product.supplier_available.is_(True), 1), else_=0)),
                else_=Product.stock - held)


def product_query(filters: ProductFilters, *, public=True):
    query = select(Product).join(Category)
    price = display_price_expression()
    if public:
        query = query.where(Product.status == "active", Category.is_active.is_(True))
    if filters.q:
        escaped = filters.q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        match = Product.name.ilike(pattern, escape="\\")
        if not public and isinstance(filters, AdminProductFilters):
            match = or_(match, Product.sku.ilike(pattern, escape="\\"))
        query = query.where(match)
    if filters.category:
        query = query.where(Category.slug == filters.category)
    if filters.exclude_category:
        query = query.where(Category.slug != filters.exclude_category)
    if filters.category_type:
        query = query.where(Category.category_type == filters.category_type)
    for name in ("label", "pricing_type", "is_gold_karat_priced"):
        value = getattr(filters, name)
        if value is not None:
            query = query.where(getattr(Product, name) == value)
    for name, kind in (("gold_karat", "gold_karats"), ("size", "sizes"), ("color", "colors")):
        value = getattr(filters, name)
        if value is not None:
            query = query.where(select(ProductOption.id).where(ProductOption.product_id == Product.id,
                ProductOption.kind == kind, ProductOption.value == value).exists())
    if filters.size or filters.color:
        query = query.where(or_(Product.variant_revision == 0, matching_variant(filters)))
    if filters.min_price is not None:
        query = query.where(price >= filters.min_price)
    if filters.max_price is not None:
        query = query.where(price <= filters.max_price)
    if filters.in_stock is not None:
        available = available_stock_expression()
        check = available > 0 if filters.in_stock else available <= 0
        if filters.gold_karat:
            matching = matching_gold_stock(filters.gold_karat)
            check = case((Product.uses_gold_options.is_(True), matching if filters.in_stock else ~matching),
                         else_=check)
        query = query.where(or_(Product.variant_revision > 0, check) if filters.size or filters.color else check)
    if not public and isinstance(filters, AdminProductFilters):
        if filters.status is not None:
            query = query.where(Product.status == filters.status)
        if filters.category_active is not None:
            query = query.where(Category.is_active == filters.category_active)
        if filters.stock_min is not None:
            query = query.where(Product.stock >= filters.stock_min)
        if filters.stock_max is not None:
            query = query.where(Product.stock <= filters.stock_max)
        if filters.created_from is not None:
            query = query.where(Product.created_at >= filters.created_from)
        if filters.created_to is not None:
            query = query.where(Product.created_at <= filters.created_to)
    return query


def product_ordering(filters: ProductFilters):
    price = display_price_expression()
    return {
        "newest": Product.created_at.desc(), "oldest": Product.created_at.asc(),
        "price_asc": price.asc().nullslast(), "price_desc": price.desc().nullslast(),
        "name": func.lower(Product.name).asc(), "name_desc": func.lower(Product.name).desc(),
        "stock_asc": Product.stock.asc(), "stock_desc": Product.stock.desc(), "updated_desc": Product.updated_at.desc(),
    }[filters.sort]
