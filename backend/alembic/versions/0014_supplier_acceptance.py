"""Explicit supplier availability and separate post-payment merchant acceptance."""
from alembic import op
import sqlalchemy as sa

revision = "0014_supplier_acceptance"
down_revision = "0013_gold_pricing"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("catalog_products", sa.Column("availability_mode", sa.String(16), nullable=False, server_default="owned_stock"))
    op.add_column("catalog_products", sa.Column("supplier_available", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.create_check_constraint("product_availability_mode", "catalog_products", "availability_mode IN ('owned_stock','supplier')")
    op.add_column("commerce_reservations", sa.Column("availability_mode", sa.String(16), nullable=False, server_default="owned_stock"))
    op.create_check_constraint("reservation_availability_mode", "commerce_reservations", "availability_mode IN ('owned_stock','supplier')")
    op.add_column("commerce_orders", sa.Column("acceptance_status", sa.String(16), nullable=False, server_default="not_required"))
    op.create_index("ix_commerce_orders_acceptance_status", "commerce_orders", ["acceptance_status"])
    op.create_check_constraint("order_acceptance_status", "commerce_orders", "acceptance_status IN ('not_required','pending','accepted','declined')")
    op.create_table("commerce_order_acceptances",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("order_id", sa.String(36), sa.ForeignKey("commerce_orders.id", ondelete="RESTRICT"), nullable=False, unique=True),
        sa.Column("decision", sa.String(16), nullable=False),
        sa.Column("actor_id", sa.String(255), nullable=False),
        sa.Column("note", sa.String(1000), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("decision IN ('accepted','declined')", name="acceptance_decision"))


def downgrade():
    if op.get_bind().execute(sa.text("""
        SELECT EXISTS(SELECT 1 FROM commerce_order_acceptances)
        OR EXISTS(SELECT 1 FROM commerce_orders WHERE acceptance_status <> 'not_required')
        OR EXISTS(SELECT 1 FROM catalog_products WHERE availability_mode <> 'owned_stock' OR supplier_available)
        OR EXISTS(SELECT 1 FROM commerce_reservations WHERE availability_mode <> 'owned_stock')
    """)).scalar():
        raise RuntimeError("Supplier or acceptance records exist; downgrade requires a reviewed data migration.")
    op.drop_table("commerce_order_acceptances")
    op.drop_constraint("order_acceptance_status", "commerce_orders", type_="check")
    op.drop_index("ix_commerce_orders_acceptance_status", table_name="commerce_orders")
    op.drop_column("commerce_orders", "acceptance_status")
    op.drop_constraint("reservation_availability_mode", "commerce_reservations", type_="check")
    op.drop_column("commerce_reservations", "availability_mode")
    op.drop_constraint("product_availability_mode", "catalog_products", type_="check")
    op.drop_column("catalog_products", "supplier_available")
    op.drop_column("catalog_products", "availability_mode")
