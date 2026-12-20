from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKey, JSON, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Variant(Base):
    __tablename__ = "catalog_variants"
    __table_args__ = (
        UniqueConstraint("product_id", "size", "color", name="variant_selection"),
        CheckConstraint("size <> '' OR color <> ''", name="variant_dimensions"),
        CheckConstraint("price > 0 AND stock >= 0", name="variant_amounts"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    product_id: Mapped[str] = mapped_column(ForeignKey("catalog_products.id", ondelete="CASCADE"), index=True)
    sku: Mapped[str] = mapped_column(String(80), unique=True)
    # Empty dimensions make single-axis combinations unique across SQL dialects.
    size: Mapped[str] = mapped_column(String(60))
    color: Mapped[str] = mapped_column(String(60))
    price: Mapped[Decimal] = mapped_column(Numeric(16, 2))
    stock: Mapped[int]
    image_ids: Mapped[list] = mapped_column(JSON)
    is_active: Mapped[bool]
