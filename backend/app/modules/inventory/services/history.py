from sqlalchemy import func, or_, select, true

from app.core.errors import AppError
from app.modules.catalog.models.catalog import GoldOption, Product
from app.modules.catalog.models.variant import Variant
from app.modules.identity.models.profile import Profile
from app.modules.inventory.models.ledger import ExternalSale, Movement
from app.modules.inventory.schemas.history import MovementFilters
from app.modules.inventory.schemas.ledger import MovementData
from app.modules.inventory.services.sale_detail import event
from app.modules.orders.services.admin_order_filters import date_bound


def matching_entries(filters: MovementFilters):
    change = (Movement.stock_after - Movement.stock_before).label("change")
    query = select(Movement.id, Movement.created_at, change)
    if filters.product_id:
        query = query.where(Movement.product_id == str(filters.product_id))
    if filters.sale_id:
        query = query.where(Movement.sale_id == str(filters.sale_id))
    if filters.kind:
        query = query.where(Movement.kind == filters.kind)
    if filters.date_from and filters.date_to and filters.date_from > filters.date_to:
        raise AppError(code="INVALID_DATE_RANGE", message="The end date must be on or after the start date.",
                       status_code=422, field_errors={"query.date_to": ["Choose the start date or a later date."]})
    if filters.date_from:
        query = query.where(Movement.created_at >= date_bound(filters.date_from, "date_from"))
    if filters.date_to:
        query = query.where(Movement.created_at < date_bound(filters.date_to, "date_to", following=True))
    term = filters.q.strip()
    if term:
        fields = (Product.name, Product.sku, Variant.sku, ExternalSale.reference, Movement.receipt,
                  Movement.id, Movement.product_id, Movement.order_id, Movement.sale_id)
        query = (query.outerjoin(Product, Product.id == Movement.product_id)
                 .outerjoin(Variant, Variant.id == Movement.variant_id)
                 .outerjoin(ExternalSale, ExternalSale.id == Movement.sale_id)
                 .where(or_(*(column.icontains(term, autoescape=True) for column in fields))))
    return query.cte("matched_entries")


async def history(session, filters: MovementFilters):
    matched = matching_entries(filters)
    change = matched.c.change
    totals = select(
        func.count().label("total"),
        func.coalesce(func.sum(change).filter(change > 0), 0).label("pieces_in"),
        func.coalesce(func.sum(-change).filter(change < 0), 0).label("pieces_out"),
    ).select_from(matched).subquery()
    page = (select(matched.c.id).order_by(matched.c.created_at.desc(), matched.c.id)
            .limit(filters.page_size).offset((filters.page - 1) * filters.page_size).subquery())
    # One snapshot, even when the requested page has no entries.
    query = (select(Movement, totals, Product.name, Product.sku, Variant.sku, GoldOption.karat,
                    GoldOption.weight_grams, GoldOption.max_weight_grams, Profile.name, ExternalSale.reference)
             .select_from(totals.outerjoin(page, true())).outerjoin(Movement, Movement.id == page.c.id)
             .outerjoin(Product, Product.id == Movement.product_id)
             .outerjoin(Variant, Variant.id == Movement.variant_id)
             .outerjoin(GoldOption, GoldOption.id == Movement.gold_option_id)
             .outerjoin(Profile, Profile.id == Movement.actor_id)
             .outerjoin(ExternalSale, ExternalSale.id == Movement.sale_id)
             .order_by(Movement.created_at.desc(), Movement.id))
    rows = (await session.execute(query)).all()
    items = []
    for row, _, _, _, name, sku, variant, karat, weight, maximum, actor, reference in rows:
        if row:
            entry = MovementData.model_validate(row, from_attributes=True).model_dump()
            entry.update(event(row, actor))
            items.append(dict(entry, product_name=name, sku=sku, variant_sku=variant, karat=karat,
                              weight_grams=weight, max_weight_grams=maximum, sale_reference=reference))
    _, total, added, removed = rows[0][:4]
    return dict(items=items, page=filters.page, page_size=filters.page_size, total=total,
                pieces_in=added, pieces_out=removed)
