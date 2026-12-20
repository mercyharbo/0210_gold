"""Short-lived, shared counters for authentication requests."""
from alembic import op
import sqlalchemy as sa

revision = "0018_auth_limits"
down_revision = "0017_external_sales"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("auth_request_limits",
        sa.Column("bucket", sa.String(64), primary_key=True),
        sa.Column("hits", sa.Integer(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_auth_request_limits_expires_at", "auth_request_limits", ["expires_at"])


def downgrade():
    op.drop_table("auth_request_limits")
