"""Durable, deduplicated order emails with bounded attempt history."""
from alembic import op
import sqlalchemy as sa

revision = "0021_order_email"
down_revision = "0020_gold_market"
branch_labels = None
depends_on = None

TABLE = "order_email_outbox"


def upgrade():
    op.create_table(TABLE,
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("order_id", sa.String(36), sa.ForeignKey("commerce_orders.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("event", sa.String(64), nullable=False),
        sa.Column("state", sa.String(16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("history", sa.JSON(), nullable=False),
        sa.Column("provider_id", sa.String(36)),
        sa.UniqueConstraint("order_id", "event"),
        sa.CheckConstraint("state IN ('queued','sending','retry','submitted','failed','review','superseded')"))
    op.create_index("ix_order_email_due", TABLE, ["state", "due_at"])


def downgrade():
    op.execute("""DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM order_email_outbox)
        THEN RAISE EXCEPTION 'Preserve order email records before downgrade';
        END IF;
    END $$""")
    op.drop_table(TABLE)
