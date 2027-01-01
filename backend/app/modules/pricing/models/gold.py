from datetime import datetime
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Index, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

KARAT_CONSTRAINT = "karat IN (" + ",".join(f"'{number}k'" for number in range(1, 25)) + ")"


class GoldPurity(Base):
    __tablename__ = "catalog_gold_purities"
    __table_args__ = (CheckConstraint(KARAT_CONSTRAINT, name="purity_label"),)

    karat: Mapped[str] = mapped_column(String(3), primary_key=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False)


class GoldRateVersion(Base):
    __tablename__ = "catalog_gold_rate_versions"
    __table_args__ = (
        CheckConstraint("rate IS NULL OR rate > 0", name="rate_version_positive"),
        CheckConstraint("basis IN ('supplier','selling')", name="rate_version_basis"),
        CheckConstraint("(action = 'set' AND rate IS NOT NULL) OR (action = 'removed' AND rate IS NULL)", name="rate_version_action"),
        Index("ix_gold_history_pair", "karat", "basis", "recorded_at", "id"),
        Index("ix_gold_rate_versions_history", "recorded_at", "id"),
        Index("ix_gold_rate_versions_karat", "karat", "recorded_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    karat: Mapped[str] = mapped_column(String(3))
    rate: Mapped[Decimal | None] = mapped_column(Numeric(16, 2))
    basis: Mapped[str] = mapped_column(String(10))
    source_label: Mapped[str] = mapped_column(String(200))
    observed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    actor_id: Mapped[str | None] = mapped_column(ForeignKey("app_profiles.id", ondelete="SET NULL"))
    actor_name: Mapped[str | None] = mapped_column(String(255))
    method: Mapped[str | None] = mapped_column(String(24))
    market_reference: Mapped[Decimal | None] = mapped_column(Numeric(16, 2))
    supplier_cost: Mapped[Decimal | None] = mapped_column(Numeric(16, 2))
    markup_percent: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    action: Mapped[str] = mapped_column(String(10))
