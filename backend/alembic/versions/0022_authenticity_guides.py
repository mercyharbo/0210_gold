"""Allow optional shared authenticity guidance alongside product-specific facts."""
from alembic import op
import sqlalchemy as sa

revision = "0022_authenticity_guides"
down_revision = "0021_order_email"
branch_labels = None
depends_on = None

GUIDES = "catalog_product_guides"
PRODUCTS = "catalog_products"
FIELD = "authenticity_guide_id"
FK = "catalog_products_authenticity_guide_id_fkey"


def upgrade():
    op.alter_column(GUIDES, "kind", existing_type=sa.String(10), type_=sa.String(16))
    op.drop_constraint("guide_kind", GUIDES, type_="check")
    op.create_check_constraint("guide_kind", GUIDES, "kind IN ('care', 'sizing', 'authenticity')")
    op.add_column(PRODUCTS, sa.Column(FIELD, sa.String(36), nullable=True))
    op.create_foreign_key(FK, PRODUCTS, GUIDES, [FIELD], ["id"], ondelete="RESTRICT")


def downgrade():
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (SELECT 1 FROM catalog_product_guides WHERE kind = 'authenticity')
               OR EXISTS (SELECT 1 FROM catalog_products WHERE authenticity_guide_id IS NOT NULL)
            THEN RAISE EXCEPTION 'Preserve authenticity guides and links before downgrading';
            END IF;
        END $$;
    """)
    op.drop_constraint(FK, PRODUCTS, type_="foreignkey")
    op.drop_column(PRODUCTS, FIELD)
    op.drop_constraint("guide_kind", GUIDES, type_="check")
    op.create_check_constraint("guide_kind", GUIDES, "kind IN ('care', 'sizing')")
    op.alter_column(GUIDES, "kind", existing_type=sa.String(16), type_=sa.String(10))
