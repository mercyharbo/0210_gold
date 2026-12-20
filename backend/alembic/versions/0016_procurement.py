"""Supplier milestones for accepted orders. No implicit permission grants."""
from alembic import op
import sqlalchemy as sa

revision = "0016_procurement"
down_revision = "0015_order_refunds"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("commerce_orders", sa.Column("procurement_status", sa.String(24)))
    op.create_check_constraint("order_procurement_state", "commerce_orders",
        "procurement_status IS NULL OR (acceptance_status='accepted' AND procurement_status IN "
        "('pending','ordered','supplier_paid','in_transit','received','on_hold','inspected','packaged'))")
    op.create_index("ix_commerce_orders_procurement_status", "commerce_orders", ["procurement_status"])
    op.create_table("commerce_procurement_events",
        sa.Column("order_id", sa.String(36), sa.ForeignKey("commerce_orders.id", ondelete="RESTRICT"), primary_key=True),
        sa.Column("sequence", sa.Integer(), primary_key=True, autoincrement=False),
        sa.Column("request_key", sa.String(128), nullable=False),
        sa.Column("actor_id", sa.String(255), nullable=False),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("order_id", "request_key"))
    op.execute("""
        UPDATE commerce_orders o SET procurement_status='pending'
        WHERE acceptance_status='accepted' AND fulfilment_status IN ('unfulfilled','processing')
        AND EXISTS (SELECT 1 FROM commerce_order_items i WHERE i.order_id=o.id
                    AND i.snapshot->>'availability_mode'='supplier')
    """)


def downgrade():
    if op.get_bind().execute(sa.text("""
        SELECT EXISTS(SELECT 1 FROM commerce_procurement_events)
        OR EXISTS(SELECT 1 FROM app_profile_permissions WHERE permission='orders.manage_procurement')
        OR EXISTS(SELECT 1 FROM commerce_orders WHERE procurement_status IS NOT NULL)
    """)).scalar():
        raise RuntimeError("Preserve procurement state, evidence and grants before downgrade.")
    op.drop_table("commerce_procurement_events")
    op.drop_index("ix_commerce_orders_procurement_status", table_name="commerce_orders")
    op.drop_constraint("order_procurement_state", "commerce_orders", type_="check")
    op.drop_column("commerce_orders", "procurement_status")
