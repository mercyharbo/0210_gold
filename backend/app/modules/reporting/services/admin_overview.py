from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.orders.models.commerce import Order
from app.modules.reporting.schemas.admin_overview import AdminOverview, OverviewPeriod
from app.modules.reporting.services import overview_queries as queries

LAGOS = ZoneInfo("Africa/Lagos")


def reporting_window(period: OverviewPeriod, instant: datetime):
    end_date = instant.astimezone(LAGOS).date()
    start_date = end_date - timedelta(days=int(period[:-1]) - 1)
    start = datetime.combine(start_date, datetime.min.time(), LAGOS).astimezone(timezone.utc)
    end = datetime.combine(end_date + timedelta(days=1), datetime.min.time(), LAGOS).astimezone(timezone.utc)
    return start_date, end_date, start, end


def money(value):
    return Decimal(value).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


async def read_overview(session: AsyncSession, period: OverviewPeriod):
    instant = datetime.now(timezone.utc)
    start_date, end_date, start, end = reporting_window(period, instant)
    paid = queries.paid_orders(start, end)
    # Sequential queries share the request's session; never run concurrent operations on it.
    totals = (await session.execute(queries.sales_query(paid))).mappings().one()
    placed = await session.scalar(select(func.count()).select_from(Order).where(
        Order.created_at >= start, Order.created_at < end))
    days = (await session.execute(queries.trend_query(paid))).mappings().all()
    products = (await session.execute(queries.products_query(paid))).mappings().all()
    orders = (await session.execute(queries.recent_query(start, end, instant))).mappings().all()
    attention = (await session.execute(queries.attention_query())).mappings().one()
    stock = (await session.execute(queries.stock_query(instant))).mappings().one()
    indexed_days = {str(row["day"]): row for row in days}
    trend = []
    for offset in range(int(period[:-1])):
        day = start_date + timedelta(days=offset)
        values = indexed_days.get(str(day), {})
        trend.append({"date": day, "payment_received": money(values.get("amount", 0)),
                      "paid_orders": values.get("count", 0)})
    count = totals["count"]
    return AdminOverview(
        period=period, start_date=start_date, end_date=end_date, generated_at=instant,
        metrics={"payment_received": money(totals["amount"]), "paid_orders": count,
                 "average_order_value": money(totals["amount"] / count) if count else Decimal("0.00"),
                 "accepted_sales": money(totals["sales"]), "accepted_orders": totals["accepted"],
                 "orders_placed": placed},
        trend=trend,
        top_products=[{"product_id": row["product_id"], "name": row["name"] or "Deleted product",
                       "quantity": row["quantity"], "amount": money(row["amount"])} for row in products],
        recent_orders=[{"id": row["id"], "recipient_name": (
                            row["shipping"].get("name") or row["shipping"].get("recipient_name") or "Customer"
                        ),
                        "acceptance_status": row["acceptance_status"],
                        "checkout_type": "signed_in" if row["customer_id"] else "guest",
                        "created_at": row["created_at"], "total": money(row["total"]),
                        "status": row["status"], "fulfilment_status": row["fulfilment_status"]} for row in orders],
        attention={**attention, **stock},
    )
