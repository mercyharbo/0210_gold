"""Private market observations and expiry for reviewed selling rates."""
from alembic import op
import sqlalchemy as sa

revision = "0020_gold_market"
down_revision = "0019_variants"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("catalog_gold_rates", sa.Column("expires_at", sa.DateTime(timezone=True)))
    op.create_table("gold_market_observations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("usd_per_ounce", sa.Numeric(24, 12), nullable=False),
        sa.Column("ngn_per_usd", sa.Numeric(24, 12), nullable=False),
        sa.Column("gold_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("fx_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("usd_per_ounce > 0 AND ngn_per_usd > 0"),
        sa.UniqueConstraint("gold_at", "fx_at"))


def downgrade():
    op.execute("""DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM gold_market_observations)
            OR EXISTS (SELECT 1 FROM catalog_gold_rates WHERE expires_at IS NOT NULL)
        THEN RAISE EXCEPTION 'Preserve market observations and rate expiry before downgrade';
        END IF;
    END $$""")
    op.drop_table("gold_market_observations")
    op.drop_column("catalog_gold_rates", "expires_at")
