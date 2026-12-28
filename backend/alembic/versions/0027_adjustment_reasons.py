"""Keep historical movement notes intact and classify new adjustments."""
from alembic import op
import sqlalchemy as sa

revision = "0027_adjustment_reasons"
down_revision = "0026_external_sale_lines"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("inventory_movements", sa.Column("reason_code", sa.String(24), nullable=True))


def downgrade():
    op.drop_column("inventory_movements", "reason_code")
