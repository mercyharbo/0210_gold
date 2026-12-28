from datetime import timezone

from sqlalchemy import func, select, true
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.modules.identity.models.profile import Profile
from app.modules.inventory.models.ledger import ExternalSale, Movement
from app.modules.inventory.services.external_sales import sale_data
from app.modules.orders.services.commerce_common import reject


def event(row, name):
    timestamp = row.created_at
    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(tzinfo=timezone.utc)
    return dict(created_at=timestamp, actor_id=row.actor_id, actor_name=name)


async def sale_detail(session: AsyncSession, identifier: str, page: int, page_size: int, contacts: bool):
    receipts = select(Movement).where(
        Movement.sale_id == identifier, Movement.kind.in_(("sale", "balance")), Movement.receipt.is_not(None),
    ).cte("receipts")
    count = select(func.count()).select_from(receipts).scalar_subquery()
    payment = aliased(Movement, select(receipts).order_by(
        receipts.c.created_at.desc(), receipts.c.kind, receipts.c.id,
    ).offset((page - 1) * page_size).limit(page_size).subquery())

    # A closure has one movement per product. Only the first has a request key.
    closed = select(Movement).where(
        Movement.sale_id == identifier, Movement.kind.in_(("cancelled", "returned")),
    ).cte("closed")
    restored = select(func.sum(closed.c.stock_after - closed.c.stock_before)).scalar_subquery()
    closure = aliased(Movement, select(closed).where(closed.c.request_key.is_not(None)).limit(1).subquery())
    closer = aliased(Profile)

    # Read the financial state, receipt page and closure in the same database snapshot.
    query = (select(ExternalSale, payment, Profile.name, count, closure, closer.name, restored)
             .select_from(ExternalSale).where(ExternalSale.id == identifier)
             .outerjoin(payment, true()).outerjoin(Profile, Profile.id == payment.actor_id)
             .outerjoin(closure, true()).outerjoin(closer, closer.id == closure.actor_id)
             .order_by(payment.created_at.desc(), payment.kind, payment.id)
             .execution_options(populate_existing=True))
    rows = (await session.execute(query)).all()
    if not rows:
        reject("SALE_NOT_FOUND", "External sale was not found.", 404)

    record, _, _, total, close, staff, quantity = rows[0]
    sale = sale_data(record)
    if not contacts:
        sale.customer = None
    payments = [
        dict(**event(row, name), id=row.id, kind=row.kind, receipt=row.receipt, amount=row.amount)
        for _, row, name, *_ in rows if row is not None
    ]
    result = None
    if close:
        result = dict(**event(close, staff), action=close.kind, reason=close.reason, restored_quantity=quantity)
    return dict(sale=sale, payments=dict(items=payments, page=page, page_size=page_size, total=total), closure=result)
