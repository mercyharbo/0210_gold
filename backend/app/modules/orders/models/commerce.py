"""Durable checkout snapshots and legacy/product-weight inventory holds."""
from datetime import datetime
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, JSON, Numeric, String, UniqueConstraint, func, text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


def new_id():
    return str(uuid4())


class Quote(Base):
    __tablename__ = "commerce_quotes"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    __table_args__ = (CheckConstraint("(customer_id IS NULL) <> (guest_session_id IS NULL)", name="quote_checkout_owner"),)
    customer_id: Mapped[str | None] = mapped_column(ForeignKey("app_profiles.id", ondelete="RESTRICT"), index=True)
    guest_session_id: Mapped[str | None] = mapped_column(ForeignKey("commerce_guest_sessions.id", ondelete="RESTRICT"), index=True)
    request: Mapped[dict] = mapped_column(JSON)
    snapshot: Mapped[dict] = mapped_column(JSON)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Order(Base):
    __tablename__ = "commerce_orders"
    __table_args__ = (
        UniqueConstraint("customer_id", "request_key"),
        UniqueConstraint("guest_session_id", "request_key", name="order_guest_request_key"),
        CheckConstraint("(customer_id IS NULL) <> (guest_session_id IS NULL)", name="order_checkout_owner"),
        CheckConstraint("subtotal >= 0 AND delivery >= 0 AND total > 0"),
        CheckConstraint("procurement_status IS NULL OR (acceptance_status='accepted' AND procurement_status IN "
                        "('pending','ordered','supplier_paid','in_transit','received','on_hold','inspected','packaged'))",
                        name="order_procurement_state"),
        CheckConstraint("refund_status IS NULL OR (acceptance_status='declined' AND refund_status IN "
                        "('requested','submitting','processing','failed','confirmed','review','manual'))", name="order_refund_state"),
        CheckConstraint("status IN ('awaiting_payment','paid','cancelled','expired','payment_review')"),
        CheckConstraint("acceptance_status IN ('not_required','pending','accepted','declined')", name="order_acceptance_status"),
        CheckConstraint("fulfilment_status IN ('unfulfilled','processing','shipped','delivered')", name="order_fulfilment_status"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    customer_id: Mapped[str | None] = mapped_column(ForeignKey("app_profiles.id", ondelete="RESTRICT"), index=True)
    guest_session_id: Mapped[str | None] = mapped_column(ForeignKey("commerce_guest_sessions.id", ondelete="RESTRICT"), index=True)
    last_verification_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    quote_id: Mapped[str] = mapped_column(ForeignKey("commerce_quotes.id", ondelete="RESTRICT"), unique=True)
    request_key: Mapped[str] = mapped_column(String(128))
    request_hash: Mapped[str] = mapped_column(String(64))
    customer_email: Mapped[str] = mapped_column(String(320))
    shipping: Mapped[dict] = mapped_column(JSON)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    delivery: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    total: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    currency: Mapped[str] = mapped_column(String(3), default="NGN")
    status: Mapped[str] = mapped_column(String(24), default="awaiting_payment", index=True)
    review_reason: Mapped[str | None] = mapped_column(String(100))
    refund_status: Mapped[str | None] = mapped_column(String(16), index=True)
    procurement_status: Mapped[str | None] = mapped_column(String(24), index=True)
    acceptance_status: Mapped[str] = mapped_column(String(16), default="not_required", server_default="not_required", index=True)
    fulfilment_status: Mapped[str] = mapped_column(String(20), default="unfulfilled", server_default="unfulfilled")
    carrier: Mapped[str | None] = mapped_column(String(100))
    tracking_reference: Mapped[str | None] = mapped_column(String(200))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class OrderItem(Base):
    __tablename__ = "commerce_order_items"
    __table_args__ = (CheckConstraint("quantity > 0 AND unit_price > 0"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    order_id: Mapped[str] = mapped_column(ForeignKey("commerce_orders.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[str | None] = mapped_column(ForeignKey("catalog_products.id", ondelete="SET NULL"))
    snapshot: Mapped[dict] = mapped_column(JSON)
    quantity: Mapped[int] = mapped_column(Integer)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    position: Mapped[int] = mapped_column(Integer)


class Reservation(Base):
    __tablename__ = "commerce_reservations"
    __table_args__ = (
        Index("reservation_legacy_unique", "order_id", "product_id", unique=True,
              postgresql_where=text("gold_option_id IS NULL AND variant_id IS NULL"),
              sqlite_where=text("gold_option_id IS NULL AND variant_id IS NULL")),
        Index("reservation_variant_unique", "order_id", "variant_id", unique=True,
              postgresql_where=text("variant_id IS NOT NULL"), sqlite_where=text("variant_id IS NOT NULL")),
        CheckConstraint("variant_id IS NULL OR gold_option_id IS NULL", name="commerce_reservations_selection"),
        Index("reservation_gold_unique", "order_id", "gold_option_id", unique=True,
              postgresql_where=text("gold_option_id IS NOT NULL"), sqlite_where=text("gold_option_id IS NOT NULL")),
        CheckConstraint("quantity > 0"),
        CheckConstraint("availability_mode IN ('owned_stock','supplier')", name="reservation_availability_mode"),
        CheckConstraint("status IN ('held','consumed','released')"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    order_id: Mapped[str] = mapped_column(ForeignKey("commerce_orders.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[str | None] = mapped_column(ForeignKey("catalog_products.id", ondelete="SET NULL"), index=True)
    availability_mode: Mapped[str] = mapped_column(String(16), default="owned_stock", server_default="owned_stock")
    quantity: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(12), default="held")
    variant_id: Mapped[str | None] = mapped_column(ForeignKey("catalog_variants.id", ondelete="RESTRICT"), index=True)
    gold_option_id: Mapped[str | None] = mapped_column(ForeignKey("catalog_gold_options.id", ondelete="RESTRICT"), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class GuestCheckoutSession(Base):
    __tablename__ = "commerce_guest_sessions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    peer_hash: Mapped[str] = mapped_column(String(64), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
