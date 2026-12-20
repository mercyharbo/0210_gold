from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, JSON, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.modules.orders.models.commerce import new_id


class ExternalSale(Base):
    __tablename__ = "inventory_external_sales"
    __table_args__ = (
        CheckConstraint("quantity > 0 AND total > 0 AND collected > 0 AND collected <= total", name="external_amounts"),
        CheckConstraint("channel IN ('instagram','whatsapp','offline')", name="external_channel"),
        CheckConstraint("status IN ('deposit','completed','returned','cancelled')", name="external_status"),
        Index("ix_external_queue", "status", "created_at"),
        CheckConstraint("variant_id IS NULL OR gold_option_id IS NULL", name="inventory_external_sales_selection"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    reference: Mapped[str] = mapped_column(String(100), unique=True)
    channel: Mapped[str] = mapped_column(String(16))
    product_id: Mapped[str] = mapped_column(ForeignKey("catalog_products.id", ondelete="RESTRICT"), index=True)
    gold_option_id: Mapped[str | None] = mapped_column(ForeignKey("catalog_gold_options.id", ondelete="RESTRICT"))
    variant_id: Mapped[str | None] = mapped_column(ForeignKey("catalog_variants.id", ondelete="RESTRICT"))
    snapshot: Mapped[dict] = mapped_column(JSON)
    quantity: Mapped[int]
    total: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    collected: Mapped[Decimal] = mapped_column(Numeric(18, 2))
    status: Mapped[str] = mapped_column(String(16))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


    @property
    def balance_due(self) -> Decimal:
        return self.total - self.collected if self.status == "deposit" else Decimal("0.00")


class Movement(Base):
    __tablename__ = "inventory_movements"
    __table_args__ = (
        CheckConstraint("stock_before >= 0 AND stock_after >= 0 AND amount >= 0", name="movement_bounds"),
        Index("ix_inventory_product_time", "product_id", "created_at"),
        Index("ix_inventory_time", "created_at", "id"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    sale_id: Mapped[str | None] = mapped_column(ForeignKey("inventory_external_sales.id", ondelete="RESTRICT"), index=True)
    # Historical identifiers survive catalogue retirement.
    product_id: Mapped[str] = mapped_column(String(36))
    gold_option_id: Mapped[str | None] = mapped_column(String(36))
    variant_id: Mapped[str | None] = mapped_column(String(36))
    order_id: Mapped[str | None] = mapped_column(String(36))
    actor_id: Mapped[str | None] = mapped_column(String(255))
    kind: Mapped[str] = mapped_column(String(24))
    stock_before: Mapped[int]
    stock_after: Mapped[int]
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), default=0)
    reason: Mapped[str] = mapped_column(String(500))
    receipt: Mapped[str | None] = mapped_column(String(100), unique=True)
    request_key: Mapped[str | None] = mapped_column(String(128), unique=True)
    request_hash: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
