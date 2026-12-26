"""Reusable product guidance and durable catalog code allocation."""
from datetime import datetime
from uuid import uuid4

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class ProductGuide(Base):
    __tablename__ = "catalog_product_guides"
    __table_args__ = (CheckConstraint("kind IN ('care', 'sizing', 'authenticity')", name="guide_kind"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    kind: Mapped[str] = mapped_column(String(16))
    title: Mapped[str] = mapped_column(String(150))
    content_markdown: Mapped[str] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class SkuCounter(Base):
    __tablename__ = "catalog_sku_counters"
    __table_args__ = (CheckConstraint("last_value > 0", name="sku_counter_positive"),)

    code: Mapped[str] = mapped_column(String(4), primary_key=True)
    last_value: Mapped[int] = mapped_column(BigInteger)


class RelatedProduct(Base):
    __tablename__ = "catalog_related_products"
    __table_args__ = (
        CheckConstraint("product_id <> related_product_id", name="related_not_self"),
        CheckConstraint("position >= 0", name="related_position"),
    )

    product_id: Mapped[str] = mapped_column(ForeignKey("catalog_products.id", ondelete="CASCADE"), primary_key=True)
    related_product_id: Mapped[str] = mapped_column(ForeignKey("catalog_products.id", ondelete="CASCADE"), primary_key=True, index=True)
    position: Mapped[int] = mapped_column(Integer)
