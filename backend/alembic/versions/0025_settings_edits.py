"""Keep the latest private edit per settings section separate from public values."""
from alembic import op
import sqlalchemy as sa

revision = "0025_settings_edits"
down_revision = "0024_rate_history"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("catalog_settings", sa.Column("section_edits", sa.JSON(), nullable=True))


def downgrade():
    connection = op.get_bind()
    if connection.dialect.name == "postgresql":
        op.execute("LOCK TABLE catalog_settings IN ACCESS EXCLUSIVE MODE")
    if connection.scalar(sa.text("SELECT count(*) FROM catalog_settings WHERE section_edits IS NOT NULL")):
        raise RuntimeError("Preserve settings and edit records before downgrading.")
    op.drop_column("catalog_settings", "section_edits")
