from sqlalchemy import func, select

from app.core.errors import AppError
from app.modules.inventory.models.ledger import ExternalSale, Movement
from app.modules.inventory.schemas.ledger import ChannelData
from app.modules.orders.services.admin_order_filters import date_bound
from app.modules.reporting.services.overview_queries import metrics_query, paid_orders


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
