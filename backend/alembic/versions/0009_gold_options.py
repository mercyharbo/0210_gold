"""Opt-in gold weight stock; preserve all legacy records and snapshots."""
from alembic import op
import sqlalchemy as sa

revision = "0009_gold_options"
down_revision = "0008_guest_checkout"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("catalog_products", sa.Column("uses_gold_options", sa.Boolean(), server_default=sa.false(), nullable=False))
    op.create_table("catalog_gold_options",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("product_id", sa.String(36), sa.ForeignKey("catalog_products.id", ondelete="CASCADE"), nullable=False),
        sa.Column("karat", sa.String(3), nullable=False),
        sa.Column("weight_grams", sa.Numeric(12, 3), nullable=False),
        sa.Column("stock", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.UniqueConstraint("product_id", "karat", "weight_grams"),
        sa.CheckConstraint("stock >= 0 AND weight_grams > 0"),
        sa.CheckConstraint("karat IN ('18k','22k','24k')"))
    op.create_index("ix_catalog_gold_options_product_id", "catalog_gold_options", ["product_id"])
    op.add_column("commerce_reservations", sa.Column("gold_option_id", sa.String(36),
        sa.ForeignKey("catalog_gold_options.id", name="reservation_gold_option_fk", ondelete="RESTRICT")))
    op.drop_constraint("commerce_reservations_order_id_product_id_key", "commerce_reservations", type_="unique")
    op.create_index("ix_commerce_reservations_gold_option_id", "commerce_reservations", ["gold_option_id"])
    op.create_index("reservation_legacy_unique", "commerce_reservations", ["order_id", "product_id"], unique=True,
                    postgresql_where=sa.text("gold_option_id IS NULL"))
    op.create_index("reservation_gold_unique", "commerce_reservations", ["order_id", "gold_option_id"], unique=True,
                    postgresql_where=sa.text("gold_option_id IS NOT NULL"))


def downgrade():
    connection = op.get_bind()
    if connection.execute(sa.text("SELECT EXISTS(SELECT 1 FROM commerce_reservations WHERE gold_option_id IS NOT NULL) OR EXISTS(SELECT 1 FROM catalog_products WHERE uses_gold_options) ")).scalar():
        raise RuntimeError("Gold options are in use; downgrade requires an explicitly reviewed data migration.")
    op.drop_index("reservation_gold_unique", "commerce_reservations")
    op.drop_index("reservation_legacy_unique", "commerce_reservations")
    op.drop_index("ix_commerce_reservations_gold_option_id", "commerce_reservations")
    op.drop_constraint("reservation_gold_option_fk", "commerce_reservations", type_="foreignkey")
    op.drop_column("commerce_reservations", "gold_option_id")
    op.create_unique_constraint("commerce_reservations_order_id_product_id_key", "commerce_reservations", ["order_id", "product_id"])
    op.drop_table("catalog_gold_options")
    op.drop_column("catalog_products", "uses_gold_options")
