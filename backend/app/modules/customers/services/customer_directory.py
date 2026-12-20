from datetime import timedelta

from sqlalchemy import func, or_, select

from app.modules.orders.models.commerce import Order
from app.modules.identity.models.profile import Profile
from app.modules.customers.schemas.account import CustomerData
from app.modules.identity.schemas.auth import ProfileData
from app.modules.customers.schemas.customer_directory import Buyer, CustomerSort, Direction
from app.modules.orders.services.commerce_common import now


def account_orders():
    paid = Order.status == "paid"
    return (select(Order.customer_id, func.count().label("orders"),
                   func.count().filter(paid).label("paid"),
                   func.sum(Order.total).filter(paid).label("amount"))
            .where(Order.customer_id.is_not(None))
            .group_by(Order.customer_id).subquery())


async def customer_metrics(session):
    orders = account_orders()
    end = now()
    recent = Profile.created_at.between(end - timedelta(days=30), end)
    query = (select(func.count().label("total_customers"),
                    func.count().filter(recent).label("new_customers"),
                    func.count().filter(orders.c.paid >= 1).label("paying_customers"),
                    func.count().filter(orders.c.paid >= 2).label("repeat_buyers"))
             .select_from(Profile).outerjoin(orders, orders.c.customer_id == Profile.id)
             .where(Profile.role == "customer"))
    return (await session.execute(query)).mappings().one()


async def customer_page(session, page: int, page_size: int, q: str | None,
                        buyer: Buyer, sort: CustomerSort, direction: Direction):
    orders = account_orders()
    count = func.coalesce(orders.c.orders, 0)
    paid = func.coalesce(orders.c.paid, 0)
    amount = func.coalesce(orders.c.amount, 0)
    filters = [Profile.role == "customer"]
    if q and q.strip():
        value = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        fields = (Profile.name, Profile.first_name, Profile.last_name, Profile.email, Profile.phone)
        filters.append(or_(*(field.ilike(f"%{value}%", escape="\\") for field in fields)))
    if buyer != "all":
        filters.append({"unpaid": paid == 0, "paying": paid >= 1,
                        "once": paid == 1, "repeat": paid >= 2}[buyer])

    join = orders.c.customer_id == Profile.id
    total_query = select(func.count()).select_from(Profile)
    if buyer != "all":
        total_query = total_query.outerjoin(orders, join)
    total = await session.scalar(total_query.where(*filters))

    column = {"joined": Profile.created_at, "name": func.lower(Profile.name),
              "orders": count, "paid_orders": paid, "paid_total": amount}[sort]
    ordering = column.asc() if direction == "asc" else column.desc()
    query = (select(Profile, count, paid, amount).outerjoin(orders, join)
             .where(*filters).order_by(ordering, Profile.id)
             .offset((page - 1) * page_size).limit(page_size))
    rows = (await session.execute(query)).all()
    items = [
        CustomerData(profile=ProfileData.model_validate(profile), order_count=all_orders,
                     paid_order_count=paid_orders, paid_total=format(paid_total, ".2f"))
        for profile, all_orders, paid_orders, paid_total in rows
    ]
    return {"items": items, "page": page, "page_size": page_size, "total": total}
