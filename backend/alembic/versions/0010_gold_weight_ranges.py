"""Add opt-in whole-gram ranges without altering existing exact-weight records."""
from alembic import op
import sqlalchemy as sa

revision = "0010_gold_weight_ranges"
down_revision = "0009_gold_options"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("catalog_gold_options", sa.Column("max_weight_grams", sa.Integer(), nullable=True))
    op.create_check_constraint("gold_range_bounds", "catalog_gold_options",
        "max_weight_grams IS NULL OR (weight_grams = 1 AND max_weight_grams BETWEEN 1 AND 999999999)")


def downgrade():
    if op.get_bind().execute(sa.text("SELECT EXISTS(SELECT 1 FROM catalog_gold_options WHERE max_weight_grams IS NOT NULL)")).scalar():
        raise RuntimeError("Weight ranges are in use; downgrade requires an explicitly reviewed data migration.")
    op.drop_constraint("gold_range_bounds", "catalog_gold_options", type_="check")
    op.drop_column("catalog_gold_options", "max_weight_grams")
