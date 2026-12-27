"""Capture rate decisions without inferring old prices or operator identities."""
from alembic import op
import sqlalchemy as sa

revision = "0024_rate_history"
down_revision = "0023_dual_gold_rates"
branch_labels = None
depends_on = None

TABLE = "catalog_gold_rate_versions"
INDEX = "ix_gold_history_pair"
COLUMNS = {
    "actor_name": sa.String(255),
    "method": sa.String(24),
    "market_reference": sa.Numeric(16, 2),
    "supplier_cost": sa.Numeric(16, 2),
    "markup_percent": sa.Numeric(5, 2),
    "expires_at": sa.DateTime(timezone=True),
}


def upgrade():
    for name, kind in COLUMNS.items():
        op.add_column(TABLE, sa.Column(name, kind, nullable=True))
    op.create_index(INDEX, TABLE, ["karat", "basis", "recorded_at", "id"])


def downgrade():
    op.execute("""
        LOCK TABLE catalog_gold_rate_versions IN ACCESS EXCLUSIVE MODE
    """)
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM catalog_gold_rate_versions
                       WHERE method IS NOT NULL OR actor_name IS NOT NULL OR market_reference IS NOT NULL
                          OR supplier_cost IS NOT NULL OR markup_percent IS NOT NULL OR expires_at IS NOT NULL)
            THEN RAISE EXCEPTION 'Preserve pricing history snapshots before downgrading';
            END IF;
        END $$;
    """)
    op.drop_index(INDEX, table_name=TABLE)
    for name in reversed(COLUMNS):
        op.drop_column(TABLE, name)
