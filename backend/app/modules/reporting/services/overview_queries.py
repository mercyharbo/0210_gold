"""Bounded, read-only overview queries. No order normalization or provider calls."""
from sqlalchemy import case, func, select

from app.modules.catalog.models.catalog import Category, Product
from app.modules.inventory.services.stock_queries import live_holds
from app.modules.orders.models.commerce import Order, OrderItem
from app.modules.payments.models.payments import PaymentAudit


def paid_orders(start, end):
    receipts = select(
        PaymentAudit.order_id, PaymentAudit.amount, PaymentAudit.created_at.label("received_at"),
        func.row_number().over(partition_by=PaymentAudit.order_id,
                               order_by=(PaymentAudit.created_at, PaymentAudit.id)).label("position"),
    ).where(PaymentAudit.kind == "payment_received", PaymentAudit.charge_id.is_not(None),
            PaymentAudit.currency == "NGN", PaymentAudit.amount > 0).cte("receipts")
    return select(receipts.c.order_id, receipts.c.amount, receipts.c.received_at,
                  Order.acceptance_status).join(
        Order, Order.id == receipts.c.order_id,
    ).where(receipts.c.position == 1, Order.status == "paid", Order.currency == "NGN",
            receipts.c.received_at >= start, receipts.c.received_at < end).cte("paid")


def metrics_query(paid):
    return select(func.coalesce(func.sum(paid.c.amount), 0).label("amount"),
                  func.count().label("count")).select_from(paid)


def sales_query(paid):
    accepted = paid.c.acceptance_status.in_(("accepted", "not_required"))
    return metrics_query(paid).add_columns(
        func.coalesce(func.sum(paid.c.amount).filter(accepted), 0).label("sales"),
        func.count().filter(accepted).label("accepted"),
    )


def trend_query(paid):
    day = func.date(func.timezone("Africa/Lagos", paid.c.received_at))
    return select(day.label("day"), func.sum(paid.c.amount).label("amount"),
                  func.count().label("count")).group_by(day).order_by(day)


def products_query(paid):
    # Retain original snapshot identity after the nullable FK is cleared by deletion.
    identity = func.coalesce(OrderItem.product_id, OrderItem.snapshot["product_id"].as_string(),
                             OrderItem.snapshot["name"].as_string(), OrderItem.id)
    items = select(
        OrderItem.product_id, identity.label("identity"),
        OrderItem.snapshot["name"].as_string().label("name"),
        OrderItem.quantity, (OrderItem.unit_price * OrderItem.quantity).label("amount"),
        func.row_number().over(partition_by=identity,
                               order_by=(paid.c.received_at.desc(), OrderItem.id)).label("position"),
    ).join(paid, paid.c.order_id == OrderItem.order_id).where(
        paid.c.acceptance_status.in_(("accepted", "not_required")),
    ).cte("sold_items")
    return select(
        items.c.product_id,
        func.max(case((items.c.position == 1, items.c.name))).label("name"),
        func.sum(items.c.quantity).label("quantity"), func.sum(items.c.amount).label("amount"),
    ).group_by(items.c.identity, items.c.product_id).order_by(
        func.sum(items.c.quantity).desc(), func.sum(items.c.amount).desc(), items.c.identity,
    ).limit(5)


def recent_query(start, end, instant):
    status = case(((Order.status == "awaiting_payment") & (Order.expires_at <= instant), "expired"),
                  else_=Order.status)
    return select(Order.id, Order.shipping, Order.customer_id, Order.created_at, Order.total,
                  status.label("status"), Order.acceptance_status, Order.fulfilment_status).where(
        Order.created_at >= start, Order.created_at < end,
    ).order_by(Order.created_at.desc(), Order.id).limit(5)


def attention_query():
    paid = Order.status == "paid"
    accepted = paid & Order.acceptance_status.in_(("accepted", "not_required"))
    unfulfilled = Order.fulfilment_status == "unfulfilled"
    packed = Order.procurement_status.is_(None) | (Order.procurement_status == "packaged")
    return select(
        func.count().filter(paid & unfulfilled & (Order.acceptance_status == "pending")).label("pending_decisions"),
        func.count().filter(accepted & unfulfilled).label("awaiting_preparation"),
        func.count().filter(accepted & (Order.fulfilment_status == "processing") & packed).label("ready_to_dispatch"),
        func.count().filter(accepted & (Order.procurement_status == "on_hold")).label("inspection_holds"),
        func.count().filter(Order.status == "payment_review").label("payment_reviews"),
        func.count().filter(Order.refund_status.in_(("requested", "failed", "manual", "review"))).label("refund_follow_up"),
    ).select_from(Order)


def stock_query(instant):
    held = live_holds(instant).c
    holds = select(held.product_id, func.sum(held.held).label("quantity")).group_by(held.product_id).subquery()
    remaining = Product.stock - func.coalesce(holds.c.quantity, 0)
    return select(
        func.count().filter(remaining.between(1, 5)).label("low_stock_products"),
        func.count().filter(remaining <= 0).label("out_of_stock_products"),
        func.coalesce(func.sum(case((remaining > 0, remaining), else_=0)), 0).label("available_units"),
    ).select_from(Product).join(Category, Product.category_id == Category.id).outerjoin(
        holds, holds.c.product_id == Product.id,
    ).where(Product.status == "active", Category.is_active.is_(True), Product.availability_mode == "owned_stock")
