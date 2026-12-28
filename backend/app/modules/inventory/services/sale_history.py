from sqlalchemy import and_, func, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.inventory.models.ledger import ExternalSale as Sale, ExternalSaleLine as Line
from app.modules.inventory.schemas.sale_history import SaleFilters
from app.modules.inventory.services.external_sales import sale_data
from app.modules.orders.services.admin_order_filters import date_bound


def snapshot_match(snapshot, term):
    return or_(*(snapshot[key].as_string().icontains(term, autoescape=True)
                 for key in ("name", "sku", "variant_sku")))


def matching_sales(filters: SaleFilters):
    query = select(Sale.id, Sale.status, Sale.created_at, Sale.total, Sale.collected)
    if filters.date_from and filters.date_to and filters.date_from > filters.date_to:
        raise AppError(code="INVALID_DATE_RANGE", message="The end date must be on or after the start date.",
                       status_code=422, field_errors={"query.date_to": ["Choose the start date or a later date."]})
    if filters.date_from:
        query = query.where(Sale.created_at >= date_bound(filters.date_from, "date_from"))
    if filters.date_to:
        query = query.where(Sale.created_at < date_bound(filters.date_to, "date_to", following=True))
    if filters.reference:
        query = query.where(Sale.reference == filters.reference.upper())
    if filters.channel:
        query = query.where(Sale.channel == filters.channel)
    if filters.status:
        query = query.where(Sale.status == filters.status)
    if filters.outstanding_only:
        query = query.where(Sale.status == "deposit", Sale.total > Sale.collected)
    term = filters.q.strip()
    if term:
        # Match historical snapshots, including pre-0026 headers. Never multiply receipts by line count.
        query = query.where(or_(
            Sale.reference.icontains(term, autoescape=True),
            snapshot_match(Sale.snapshot, term),
            Sale.lines.any(snapshot_match(Line.snapshot, term)),
        ))
    return query.cte("matched_sales")


async def sale_history(session: AsyncSession, filters: SaleFilters):
    matched = matching_sales(filters)
    row = matched.c
    active = row.status.in_(("deposit", "completed"))
    outstanding = and_(row.status == "deposit", row.total > row.collected)
    summary = select(
        func.count().label("count"),
        func.coalesce(func.sum(row.total).filter(active), 0).label("total"),
        func.coalesce(func.sum(row.collected).filter(active), 0).label("collected"),
        func.coalesce(func.sum(row.total - row.collected).filter(outstanding), 0).label("balance_due"),
        func.count().filter(outstanding).label("open_deposits"),
    ).select_from(matched).subquery()
    page = (select(row.id).order_by(row.created_at.desc(), row.id)
            .limit(filters.page_size).offset((filters.page - 1) * filters.page_size).subquery())
    # Preserve the summary even for an empty or out-of-range page.
    statement = (select(Sale, summary).select_from(summary.outerjoin(page, true()))
                 .outerjoin(Sale, Sale.id == page.c.id).order_by(Sale.created_at.desc(), Sale.id))
    rows = (await session.execute(statement)).all()
    _, count, total, collected, balance, deposits = rows[0]
    return dict(
        items=[sale_data(result[0]) for result in rows if result[0] is not None],
        total=count, page=filters.page, page_size=filters.page_size,
        summary=dict(total=total, collected=collected, balance_due=balance, open_deposits=deposits),
    )
