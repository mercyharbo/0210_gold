"""Add private contacts and ordered selections without rewriting historical external sales."""
from alembic import op
import sqlalchemy as sa

revision = "0026_external_sale_lines"
down_revision = "0025_settings_edits"
branch_labels = None
depends_on = None

SALES = "inventory_external_sales"
LINES = "inventory_external_sale_lines"


def upgrade():
    op.add_column(SALES, sa.Column("customer", sa.JSON(none_as_null=True), nullable=True))
    op.create_table(
        LINES,
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("sale_id", sa.String(36), sa.ForeignKey(f"{SALES}.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.String(36), sa.ForeignKey("catalog_products.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("gold_option_id", sa.String(36), sa.ForeignKey("catalog_gold_options.id", ondelete="RESTRICT")),
        sa.Column("variant_id", sa.String(36), sa.ForeignKey("catalog_variants.id", ondelete="RESTRICT")),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("snapshot", sa.JSON(), nullable=False),
        sa.UniqueConstraint("sale_id", "position", name="external_line_position"),
        sa.CheckConstraint("position >= 0 AND quantity > 0", name="external_line_bounds"),
        sa.CheckConstraint("variant_id IS NULL OR gold_option_id IS NULL", name="external_line_selection"),
    )
    op.create_index("ix_inventory_external_sale_lines_product_id", LINES, ["product_id"])


def downgrade():
    connection = op.get_bind()
    if connection.dialect.name == "postgresql":
        op.execute("LOCK TABLE inventory_external_sales, inventory_external_sale_lines IN ACCESS EXCLUSIVE MODE")
    if connection.scalar(sa.text("""
        SELECT EXISTS(SELECT 1 FROM inventory_external_sale_lines)
            OR EXISTS(SELECT 1 FROM inventory_external_sales WHERE customer IS NOT NULL)
    """)):
        raise RuntimeError("Preserve external sale lines and customer details before downgrading.")
    op.drop_table(LINES)
    op.drop_column(SALES, "customer")
