"""Explicit guest checkout ownership; preserve all existing customer orders."""
from alembic import op
import sqlalchemy as sa

revision = "0008_guest_checkout"
down_revision = "0007_store_brand"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("commerce_guest_sessions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("peer_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    op.create_index("ix_commerce_guest_sessions_peer_hash", "commerce_guest_sessions", ["peer_hash"])
    op.create_index("ix_commerce_guest_sessions_expires_at", "commerce_guest_sessions", ["expires_at"])
    for table, constraint in (("commerce_quotes", "quote_checkout_owner"), ("commerce_orders", "order_checkout_owner")):
        op.alter_column(table, "customer_id", existing_type=sa.String(255), nullable=True)
        op.add_column(table, sa.Column("guest_session_id", sa.String(36),
            sa.ForeignKey("commerce_guest_sessions.id", ondelete="RESTRICT")))
        op.create_index(f"ix_{table}_guest_session_id", table, ["guest_session_id"])
        op.create_check_constraint(constraint, table, "(customer_id IS NULL) <> (guest_session_id IS NULL)")
    op.create_unique_constraint("order_guest_request_key", "commerce_orders", ["guest_session_id", "request_key"])
    op.add_column("commerce_orders", sa.Column("last_verification_at", sa.DateTime(timezone=True)))


def downgrade():
    # A downgrade must not orphan or delete purchases made without an account.
    connection = op.get_bind()
    for table in ("commerce_quotes", "commerce_orders"):
        if connection.execute(sa.text(f"SELECT EXISTS (SELECT 1 FROM {table} WHERE customer_id IS NULL)")).scalar():
            raise RuntimeError("Guest checkout records exist; downgrade requires a separately reviewed retention plan.")
    op.drop_column("commerce_orders", "last_verification_at")
    op.drop_constraint("order_guest_request_key", "commerce_orders", type_="unique")
    for table, constraint in (("commerce_orders", "order_checkout_owner"), ("commerce_quotes", "quote_checkout_owner")):
        op.drop_constraint(constraint, table, type_="check")
        op.drop_index(f"ix_{table}_guest_session_id", table_name=table)
        op.drop_column(table, "guest_session_id")
        op.alter_column(table, "customer_id", existing_type=sa.String(255), nullable=False)
    op.drop_table("commerce_guest_sessions")
