"""Append-only merchant decision audit; internal notes are never public."""
from datetime import datetime
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base
from app.modules.orders.models.commerce import new_id


class OrderAcceptance(Base):
    __tablename__ = "commerce_order_acceptances"
    __table_args__ = (CheckConstraint("decision IN ('accepted','declined')", name="acceptance_decision"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    order_id: Mapped[str] = mapped_column(ForeignKey("commerce_orders.id", ondelete="RESTRICT"), unique=True)
    decision: Mapped[str] = mapped_column(String(16))
    actor_id: Mapped[str] = mapped_column(String(255))
    note: Mapped[str] = mapped_column(String(1000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
