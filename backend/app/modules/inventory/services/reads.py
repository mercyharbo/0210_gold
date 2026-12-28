from sqlalchemy import func, select

from app.core.errors import AppError
from app.modules.customers.services.account import page_rows
from app.modules.inventory.models.ledger import ExternalSale, Movement
from app.modules.inventory.schemas.ledger import ChannelData, MovementData
from app.modules.inventory.services.external_sales import sale_data
from app.modules.orders.services.admin_order_filters import date_bound
from app.modules.reporting.services.overview_queries import metrics_query, paid_orders


async def history(session, model, page, page_size, **filters):
    query = select(model).filter_by(**{key: str(value) for key, value in filters.items() if value is not None})
    rows, meta = await page_rows(session, query.order_by(model.created_at.desc(), model.id), page, page_size)
    if model is ExternalSale:
        return dict(items=[sale_data(row) for row in rows], **meta)
    return dict(items=[MovementData.model_validate(row, from_attributes=True) for row in rows], **meta)


async def channels(session, date_from, date_to):
    if date_from > date_to:
        raise AppError(code="INVALID_DATE_RANGE", message="The end date must be on or after the start date.",
                       status_code=422, field_errors={"query.date_to": ["Choose the start date or a later date."]})
    start = date_bound(date_from, "date_from")
    end = date_bound(date_to, "date_to", following=True)
    amount, count = (await session.execute(metrics_query(paid_orders(start, end)))).one()
    result = [ChannelData(channel="website", basis="bachs_verified", gross_collected=amount, receipts=count)]
    query = select(ExternalSale.channel, func.sum(Movement.amount), func.count()).select_from(Movement).join(
        ExternalSale, Movement.sale_id == ExternalSale.id
    ).where(Movement.kind.in_(("sale", "balance")), Movement.receipt.is_not(None), Movement.created_at >= start,
            Movement.created_at < end).group_by(ExternalSale.channel)
    totals = {name: (amount, count) for name, amount, count in await session.execute(query)}
    for channel in ("instagram", "whatsapp", "offline"):
        amount, count = totals.get(channel, (0, 0))
        result.append(ChannelData(channel=channel, basis="staff_recorded", gross_collected=amount, receipts=count))
    return result
