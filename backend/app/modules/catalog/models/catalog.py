"""Catalog records with legacy product stock and opt-in gold combination stock."""
from datetime import datetime
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, JSON, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.modules.pricing.models.gold import KARAT_CONSTRAINT


class CatalogRecord:
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Category(CatalogRecord, Base):
    __tablename__ = "catalog_categories"
    __table_args__ = (CheckConstraint("sort_order >= 0 AND featured_sort_order >= 0"),)
    name: Mapped[str] = mapped_column(String(150))
    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    category_type: Mapped[str] = mapped_column(String(40))
    description: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    featured_sort_order: Mapped[int] = mapped_column(Integer, default=0)
    sku_code: Mapped[str | None] = mapped_column(String(4))


class Product(CatalogRecord, Base):
    __tablename__ = "catalog_products"
    __table_args__ = (
        CheckConstraint("stock >= 0 AND making_charge >= 0"),
        CheckConstraint("availability_mode IN ('owned_stock','supplier')", name="product_availability_mode"),
        CheckConstraint("price IS NULL OR price > 0"),
        CheckConstraint("gold_weight_grams IS NULL OR gold_weight_grams > 0"),
        CheckConstraint("status IN ('draft', 'active', 'archived')"),
        CheckConstraint("pricing_type IN ('fixed', 'starting_from', 'price_on_request')"),
        CheckConstraint("product_type IN ('jewellery','clothing','footwear','bag','accessory','other')", name="product_type"),
        CheckConstraint("retail_addition_fixed >= 0 AND retail_addition_per_gram >= 0 AND retail_addition_percent BETWEEN 0 AND 100", name="gold_retail_additions"),
        CheckConstraint("(length_mm IS NULL OR length_mm > 0) AND (width_mm IS NULL OR width_mm > 0) AND (height_mm IS NULL OR height_mm > 0)", name="product_dimensions"),
    )
    name: Mapped[str] = mapped_column(String(200))
    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True)
    category_id: Mapped[str] = mapped_column(ForeignKey("catalog_categories.id", ondelete="RESTRICT"), index=True)
    pricing_type: Mapped[str] = mapped_column(String(30))
    price: Mapped[Decimal | None] = mapped_column(Numeric(16, 2))
    availability_mode: Mapped[str] = mapped_column(String(16), default="owned_stock", server_default="owned_stock")
    supplier_available: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    stock: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)
    description: Mapped[str] = mapped_column(Text)
    label: Mapped[str | None] = mapped_column(String(40))
    details: Mapped[list] = mapped_column(JSON, default=list)
    gold_weight_grams: Mapped[Decimal | None] = mapped_column(Numeric(12, 3))
    making_charge: Mapped[Decimal] = mapped_column(Numeric(16, 2), default=0)
    note: Mapped[str | None] = mapped_column(Text)
    is_gold_karat_priced: Mapped[bool] = mapped_column(Boolean, default=False)
    uses_gold_options: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    retail_addition_fixed: Mapped[Decimal] = mapped_column(Numeric(16, 2), default=0, server_default="0")
    retail_addition_per_gram: Mapped[Decimal] = mapped_column(Numeric(16, 2), default=0, server_default="0")
    retail_addition_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=0, server_default="0")
    show_gold_breakdown: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    sku: Mapped[str | None] = mapped_column(String(40), unique=True)
    variant_revision: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    product_type: Mapped[str] = mapped_column(String(20), default="other", server_default="other")
    audiences: Mapped[list] = mapped_column(JSON, default=list, server_default="[]")
    short_description: Mapped[str] = mapped_column(String(500), default="", server_default="")
    extended_description_markdown: Mapped[str] = mapped_column(Text, default="", server_default="")
    key_highlights: Mapped[list] = mapped_column(JSON, default=list, server_default="[]")
    material: Mapped[str | None] = mapped_column(String(300))
    length_mm: Mapped[Decimal | None] = mapped_column(Numeric(12, 3))
    width_mm: Mapped[Decimal | None] = mapped_column(Numeric(12, 3))
    height_mm: Mapped[Decimal | None] = mapped_column(Numeric(12, 3))
    authenticity_information: Mapped[str | None] = mapped_column(Text)
    care_guide_id: Mapped[str | None] = mapped_column(ForeignKey("catalog_product_guides.id", ondelete="RESTRICT"))
    authenticity_guide_id: Mapped[str | None] = mapped_column(ForeignKey("catalog_product_guides.id", ondelete="RESTRICT"))
    size_guide_id: Mapped[str | None] = mapped_column(ForeignKey("catalog_product_guides.id", ondelete="RESTRICT"))


class GoldOption(Base):
    __tablename__ = "catalog_gold_options"
    __table_args__ = (
        UniqueConstraint("product_id", "karat", "weight_grams"),
        CheckConstraint("stock >= 0 AND weight_grams > 0"),
        CheckConstraint(KARAT_CONSTRAINT, name="gold_option_karat_label"),
        CheckConstraint("max_weight_grams IS NULL OR (weight_grams = 1 AND max_weight_grams BETWEEN 1 AND 999999999)", name="gold_range_bounds"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    product_id: Mapped[str] = mapped_column(ForeignKey("catalog_products.id", ondelete="CASCADE"), index=True)
    karat: Mapped[str] = mapped_column(String(3))
    weight_grams: Mapped[Decimal] = mapped_column(Numeric(12, 3))
    max_weight_grams: Mapped[int | None] = mapped_column(Integer)
    stock: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class ProductOption(Base):
    __tablename__ = "catalog_product_options"
    __table_args__ = (UniqueConstraint("product_id", "kind", "value"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    product_id: Mapped[str] = mapped_column(ForeignKey("catalog_products.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(20))
    value: Mapped[str] = mapped_column(String(60))
    position: Mapped[int] = mapped_column(Integer)


class Banner(CatalogRecord, Base):
    __tablename__ = "catalog_banners"
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text)
    route: Mapped[str] = mapped_column(String(300))
    is_active: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class CategoryPreference(Base):
    __tablename__ = "catalog_category_preferences"
    profile_id: Mapped[str] = mapped_column(ForeignKey("app_profiles.id", ondelete="CASCADE"), primary_key=True)
    category_id: Mapped[str] = mapped_column(ForeignKey("catalog_categories.id", ondelete="CASCADE"), primary_key=True)


class StoreSettings(Base):
    __tablename__ = "catalog_settings"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    values: Mapped[dict] = mapped_column(JSON, default=dict)
    section_edits: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class GoldRate(Base):
    __tablename__ = "catalog_gold_rates"
    __table_args__ = (CheckConstraint("rate > 0"), CheckConstraint(KARAT_CONSTRAINT, name="gold_rate_karat_label"),
                      CheckConstraint("basis IN ('supplier','selling')", name="gold_rate_basis"))
    karat: Mapped[str] = mapped_column(String(3), primary_key=True)
    rate: Mapped[Decimal] = mapped_column(Numeric(16, 2))
    revision: Mapped[str | None] = mapped_column(String(36), default=lambda: str(uuid4()))
    basis: Mapped[str] = mapped_column(String(10), primary_key=True)
    source_label: Mapped[str] = mapped_column(String(200), default="Legacy manual rate", server_default="Legacy manual rate")
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    observed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
