"""Order-list predicates only; existing detail reads retain expiry/ownership behavior."""
from datetime import date, datetime, timedelta, timezone
from typing import Literal
from zoneinfo import ZoneInfo

from sqlalchemy import case, or_, select

from app.core.errors import AppError
from app.modules.orders.models.commerce import Order

OrderSort = Literal["newest", "oldest", "total_asc", "total_desc"]
CheckoutType = Literal["guest", "signed_in"]
LAGOS = ZoneInfo("Africa/Lagos")


def date_bound(value: date, field: str, following=False):
    try:
        day = value + timedelta(days=1) if following else value
        return datetime.combine(day, datetime.min.time(), LAGOS).astimezone(timezone.utc)
    except (OverflowError, ValueError) as error:
        raise AppError(code="INVALID_DATE_RANGE", message="Choose a valid order date range.", status_code=422,
                       field_errors={f"query.{field}": ["Choose a date within the supported calendar range."]}) from error


def order_query(instant, *, status=None, customer_id=None, q=None, fulfilment_status=None,
                checkout_type=None, date_from=None, date_to=None, acceptance_status=None):
    if date_from and date_to and date_from > date_to:
        raise AppError(code="INVALID_DATE_RANGE", message="The end date must be on or after the start date.",
                       status_code=422, field_errors={"query.date_to": ["Choose the start date or a later date."]})
    query = select(Order)
    if customer_id:
        query = query.where(Order.customer_id == customer_id)
    if status:
        effective = case(((Order.status == "awaiting_payment") & (Order.expires_at <= instant), "expired"),
                         else_=Order.status)
        query = query.where(effective == status)
    if q and q.strip():
        literal = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{literal}%"
        query = query.where(or_(Order.id.ilike(pattern, escape="\\"),
                                Order.customer_email.ilike(pattern, escape="\\"),
                                Order.shipping["name"].as_string().ilike(pattern, escape="\\")))
    if acceptance_status:
        query = query.where(Order.acceptance_status == acceptance_status)
    if fulfilment_status:
        query = query.where(Order.status == "paid", Order.fulfilment_status == fulfilment_status)
    if checkout_type == "guest":
        query = query.where(Order.guest_session_id.is_not(None))
    elif checkout_type == "signed_in":
        query = query.where(Order.customer_id.is_not(None))
    if date_from:
        query = query.where(Order.created_at >= date_bound(date_from, "date_from"))
    if date_to:
        query = query.where(Order.created_at < date_bound(date_to, "date_to", following=True))
    return query


def order_sort(sort: OrderSort):
    return {
        "newest": (Order.created_at.desc(), Order.id),
        "oldest": (Order.created_at.asc(), Order.id),
        "total_asc": (Order.total.asc(), Order.created_at.desc(), Order.id),
        "total_desc": (Order.total.desc(), Order.created_at.desc(), Order.id),
    }[sort]
