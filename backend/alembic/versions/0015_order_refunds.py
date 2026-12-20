"""Full refunds for declined paid orders. No automatic administrator grants."""
from alembic import op
import sqlalchemy as sa

revision = "0015_order_refunds"
down_revision = "0014_supplier_acceptance"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("commerce_orders", sa.Column("refund_status", sa.String(16)))
    op.create_check_constraint("order_refund_state", "commerce_orders",
        "refund_status IS NULL OR (acceptance_status='declined' AND refund_status IN "
        "('requested','submitting','processing','failed','confirmed','review','manual'))")
    op.create_index("ix_commerce_orders_refund_status", "commerce_orders", ["refund_status"])
    op.execute("UPDATE commerce_orders SET refund_status='requested' WHERE acceptance_status='declined'")
    op.create_table("commerce_refunds",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("order_id", sa.String(36), sa.ForeignKey("commerce_orders.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("charge_id", sa.String(200), sa.ForeignKey("commerce_payment_audits.charge_id", ondelete="RESTRICT"), nullable=False),
        sa.Column("provider_id", sa.String(200), unique=True),
        sa.Column("sequence", sa.Integer(), nullable=False),
        sa.UniqueConstraint("order_id", "sequence"),
        sa.Column("actor_id", sa.String(255), nullable=False),
        sa.Column("amount", sa.Numeric(18, 2), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0 AND currency = 'NGN'", name="full_refund_money"),
        sa.CheckConstraint("status IN ('submitting','processing','failed','confirmed','review')", name="refund_state"))
    op.create_index("ix_commerce_refunds_order_id", "commerce_refunds", ["order_id"])


def downgrade():
    if op.get_bind().execute(sa.text("""
        SELECT EXISTS(SELECT 1 FROM commerce_refunds)
        OR EXISTS(SELECT 1 FROM commerce_orders WHERE refund_status <> 'requested')
        OR EXISTS(SELECT 1 FROM app_profile_permissions WHERE permission='orders.manage_refunds')
    """)).scalar():
        raise RuntimeError("Preserve refund evidence and permissions before downgrade.")
    op.drop_table("commerce_refunds")
    op.drop_index("ix_commerce_orders_refund_status", table_name="commerce_orders")
    op.drop_constraint("order_refund_state", "commerce_orders", type_="check")
    op.drop_column("commerce_orders", "refund_status")
