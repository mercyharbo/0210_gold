from datetime import datetime
from uuid import uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, JSON, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class OrderEmail(Base):
    __tablename__ = "order_email_outbox"
    __table_args__ = (
        UniqueConstraint("order_id", "event"),
        CheckConstraint("state IN ('queued','sending','retry','submitted','failed','review','superseded')"),
        Index("ix_order_email_due", "state", "due_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    order_id: Mapped[str] = mapped_column(ForeignKey("commerce_orders.id", ondelete="RESTRICT"))
    event: Mapped[str] = mapped_column(String(64))
    state: Mapped[str] = mapped_column(String(16), default="queued")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    history: Mapped[list] = mapped_column(JSON, default=list)
    provider_id: Mapped[str | None] = mapped_column(String(36))
