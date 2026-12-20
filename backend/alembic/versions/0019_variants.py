"""Opt-in catalogue combinations, with selection-level holds and movement history."""
from alembic import op
import sqlalchemy as sa

revision = "0019_variants"
down_revision = "0018_auth_limits"
branch_labels = None
depends_on = None

HOLDS = "commerce_reservations"
SALES = "inventory_external_sales"
MOVES = "inventory_movements"


def legacy_index(condition):
    op.create_index("reservation_legacy_unique", HOLDS, ["order_id", "product_id"], unique=True,
                    postgresql_where=sa.text(condition))


def upgrade():
    op.add_column("catalog_products", sa.Column("variant_revision", sa.Integer(), nullable=False, server_default="0"))
    op.create_table("catalog_variants",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("product_id", sa.String(36), sa.ForeignKey("catalog_products.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sku", sa.String(80), nullable=False, unique=True),
        sa.Column("size", sa.String(60), nullable=False),
        sa.Column("color", sa.String(60), nullable=False),
        sa.Column("price", sa.Numeric(16, 2), nullable=False),
        sa.Column("stock", sa.Integer(), nullable=False),
        sa.Column("image_ids", sa.JSON(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.UniqueConstraint("product_id", "size", "color", name="variant_selection"),
        sa.CheckConstraint("size <> '' OR color <> ''", name="variant_dimensions"),
        sa.CheckConstraint("price > 0 AND stock >= 0", name="variant_amounts"))
    op.create_index("ix_catalog_variants_product_id", "catalog_variants", ["product_id"])
    op.add_column(MOVES, sa.Column("variant_id", sa.String(36)))
    for table in (HOLDS, SALES):
        op.add_column(table, sa.Column("variant_id", sa.String(36)))
        op.create_foreign_key(f"{table}_variant", table, "catalog_variants", ["variant_id"], ["id"], ondelete="RESTRICT")
        op.create_check_constraint(f"{table}_selection", table, "variant_id IS NULL OR gold_option_id IS NULL")
    op.create_index("ix_commerce_reservations_variant_id", HOLDS, ["variant_id"])
    op.drop_index("reservation_legacy_unique", table_name=HOLDS)
    legacy_index("gold_option_id IS NULL AND variant_id IS NULL")
    op.create_index("reservation_variant_unique", HOLDS, ["order_id", "variant_id"], unique=True,
                    postgresql_where=sa.text("variant_id IS NOT NULL"))


def downgrade():
    if op.get_bind().execute(sa.text("""
        SELECT EXISTS(SELECT 1 FROM catalog_variants)
        OR EXISTS(SELECT 1 FROM inventory_movements WHERE variant_id IS NOT NULL)
    """)).scalar():
        raise RuntimeError("Preserve variant stock, SKUs and history before downgrading.")
    op.drop_index("reservation_variant_unique", table_name=HOLDS)
    op.drop_index("reservation_legacy_unique", table_name=HOLDS)
    legacy_index("gold_option_id IS NULL")
    for table in (HOLDS, SALES, MOVES):
        op.drop_column(table, "variant_id")
    op.drop_table("catalog_variants")
    op.drop_column("catalog_products", "variant_revision")
