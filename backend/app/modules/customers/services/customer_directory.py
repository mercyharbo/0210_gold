from datetime import timedelta

from sqlalchemy import func, or_, select, true

from app.modules.orders.models.commerce import Order
from app.modules.identity.models.profile import Profile
from app.modules.customers.schemas.account import CustomerData
from app.modules.identity.schemas.auth import ProfileData
from app.modules.customers.schemas.customer_directory import Buyer, CustomerSort, Direction
from app.modules.orders.services.commerce_common import now


def order_totals():
    paid = Order.status == "paid"
    purchase = paid & Order.acceptance_status.in_(("accepted", "not_required"))
    return (
        func.count().label("orders"),
        func.count().filter(paid).label("paid"),
        func.coalesce(func.sum(Order.total).filter(paid), 0).label("amount"),
        func.count().filter(purchase).label("purchases"),
        func.coalesce(func.sum(Order.total).filter(purchase), 0).label("purchase_total"),
    )


def account_orders():
    return (select(Order.customer_id, *order_totals())
            .where(Order.customer_id.is_not(None))
            .group_by(Order.customer_id).subquery())


def summary(profile, orders, paid, amount, purchases, purchase_total):
    return CustomerData(
        profile=ProfileData.model_validate(profile), order_count=orders,
        paid_order_count=paid, paid_total=format(amount, ".2f"),
        purchase_count=purchases, purchase_total=format(purchase_total, ".2f"),
    )


async def customer_metrics(session):
    orders = account_orders()
    end = now()
    recent = Profile.created_at.between(end - timedelta(days=30), end)
    query = (select(func.count().label("total_customers"),
                    func.count().filter(recent).label("new_customers"),
                    func.count().filter(orders.c.purchases >= 1).label("paying_customers"),
                    func.count().filter(orders.c.purchases >= 2).label("repeat_buyers"))
             .select_from(Profile).outerjoin(orders, orders.c.customer_id == Profile.id)
             .where(Profile.role == "customer"))
    return (await session.execute(query)).mappings().one()


async def customer_page(session, page: int, page_size: int, q: str | None,
                        buyer: Buyer, sort: CustomerSort, direction: Direction):
    orders = account_orders()
    count = func.coalesce(orders.c.orders, 0)
    paid = func.coalesce(orders.c.paid, 0)
    amount = func.coalesce(orders.c.amount, 0)
    purchases = func.coalesce(orders.c.purchases, 0)
    purchase_total = func.coalesce(orders.c.purchase_total, 0)
    filters = [Profile.role == "customer"]
    if q and q.strip():
        value = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        fields = (Profile.name, Profile.first_name, Profile.last_name, Profile.email, Profile.phone)
        filters.append(or_(*(field.ilike(f"%{value}%", escape="\\") for field in fields)))
    if buyer != "all":
        filters.append({"unpaid": purchases == 0, "paying": purchases >= 1,
                        "once": purchases == 1, "repeat": purchases >= 2}[buyer])

    column = {"joined": Profile.created_at, "name": func.lower(Profile.name),
              "orders": count, "paid_orders": paid, "paid_total": amount,
              "purchases": purchases, "purchase_total": purchase_total}[sort]
    matched = (select(Profile.id, count.label("orders"), paid.label("paid"), amount.label("amount"),
                      purchases.label("purchases"), purchase_total.label("purchase_total"), column.label("sort_key"))
               .outerjoin(orders, orders.c.customer_id == Profile.id).where(*filters).cte("matched_customers"))

    def ordering(rows):
        primary = rows.sort_key.asc() if direction == "asc" else rows.sort_key.desc()
        return primary, rows.id

    # The total and page share one statement. Keep the count even for an empty page.
    totals = select(func.count().label("total")).select_from(matched).subquery()
    selected = (select(matched).order_by(*ordering(matched.c))
                .offset((page - 1) * page_size).limit(page_size).subquery())
    row = selected.c
    query = (select(totals.c.total, Profile, row.orders, row.paid, row.amount, row.purchases, row.purchase_total)
             .select_from(totals.outerjoin(selected, true()).outerjoin(Profile, Profile.id == row.id))
             .order_by(*ordering(row)))
    rows = (await session.execute(query)).all()
    items = [summary(profile, *values) for _, profile, *values in rows if profile is not None]
    return {"items": items, "page": page, "page_size": page_size, "total": rows[0].total}
