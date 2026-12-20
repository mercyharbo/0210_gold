"""Staff-recorded sales and physical stock movements. No payment or identity changes."""
from alembic import op
import sqlalchemy as sa

revision = "0017_external_sales"
down_revision = "0016_procurement"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("inventory_external_sales",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("reference", sa.String(100), nullable=False, unique=True),
        sa.Column("channel", sa.String(16), nullable=False),
        sa.Column("product_id", sa.String(36), sa.ForeignKey("catalog_products.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("gold_option_id", sa.String(36), sa.ForeignKey("catalog_gold_options.id", ondelete="RESTRICT")),
        sa.Column("snapshot", sa.JSON(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("total", sa.Numeric(18, 2), nullable=False),
        sa.Column("collected", sa.Numeric(18, 2), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("quantity > 0 AND total > 0 AND collected > 0 AND collected <= total", name="external_amounts"),
        sa.CheckConstraint("channel IN ('instagram','whatsapp','offline')", name="external_channel"),
        sa.CheckConstraint("status IN ('deposit','completed','returned','cancelled')", name="external_status"))
    op.create_index("ix_inventory_external_sales_product_id", "inventory_external_sales", ["product_id"])
    op.create_index("ix_external_queue", "inventory_external_sales", ["status", "created_at"])
    op.create_table("inventory_movements",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("sale_id", sa.String(36), sa.ForeignKey("inventory_external_sales.id", ondelete="RESTRICT")),
        sa.Column("product_id", sa.String(36), nullable=False),
        sa.Column("gold_option_id", sa.String(36)),
        sa.Column("order_id", sa.String(36)),
        sa.Column("actor_id", sa.String(255)),
        sa.Column("kind", sa.String(24), nullable=False),
        sa.Column("stock_before", sa.Integer(), nullable=False),
        sa.Column("stock_after", sa.Integer(), nullable=False),
        sa.Column("amount", sa.Numeric(18, 2), nullable=False),
        sa.Column("reason", sa.String(500), nullable=False),
        sa.Column("receipt", sa.String(100), unique=True),
        sa.Column("request_key", sa.String(128), unique=True),
        sa.Column("request_hash", sa.String(64)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("stock_before >= 0 AND stock_after >= 0 AND amount >= 0", name="movement_bounds"))
    op.create_index("ix_inventory_movements_sale_id", "inventory_movements", ["sale_id"])
    op.create_index("ix_inventory_product_time", "inventory_movements", ["product_id", "created_at"])
    op.create_index("ix_inventory_time", "inventory_movements", ["created_at", "id"])


def downgrade():
    if op.get_bind().execute(sa.text("""
        SELECT EXISTS(SELECT 1 FROM inventory_external_sales)
        OR EXISTS(SELECT 1 FROM inventory_movements)
        OR EXISTS(SELECT 1 FROM app_profile_permissions WHERE permission LIKE 'inventory.%')
    """)).scalar():
        raise RuntimeError("Preserve external sales, movement history and permissions before downgrade.")
    op.drop_table("inventory_movements")
    op.drop_table("inventory_external_sales")
