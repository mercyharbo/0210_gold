from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Numeric, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.modules.orders.models.commerce import new_id


class Refund(Base):
    __tablename__ = "commerce_refunds"
    __table_args__ = (
        UniqueConstraint("order_id", "sequence"),
        CheckConstraint("amount > 0 AND currency = 'NGN'", name="full_refund_money"),
        CheckConstraint("status IN ('submitting','processing','failed','confirmed','review')", name="refund_state"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    order_id: Mapped[str] = mapped_column(ForeignKey("commerce_orders.id", ondelete="RESTRICT"), index=True)
    charge_id: Mapped[str] = mapped_column(ForeignKey("commerce_payment_audits.charge_id", ondelete="RESTRICT"))
    provider_id: Mapped[str | None] = mapped_column(String(200), unique=True)
    sequence: Mapped[int]
    actor_id: Mapped[str] = mapped_column(String(255))
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    currency: Mapped[str] = mapped_column(String(3))
    status: Mapped[str] = mapped_column(String(16))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
