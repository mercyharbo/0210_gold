from datetime import datetime
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import CheckConstraint, DateTime, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MarketObservation(Base):
    __tablename__ = "gold_market_observations"
    __table_args__ = (
        CheckConstraint("usd_per_ounce > 0 AND ngn_per_usd > 0"),
        UniqueConstraint("gold_at", "fx_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    usd_per_ounce: Mapped[Decimal] = mapped_column(Numeric(24, 12))
    ngn_per_usd: Mapped[Decimal] = mapped_column(Numeric(24, 12))
    gold_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fx_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
