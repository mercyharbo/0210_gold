"""Give supplier and selling rates independent identities without reclassifying costs."""
from alembic import op
import sqlalchemy as sa

revision = "0023_dual_gold_rates"
down_revision = "0022_authenticity_guides"
branch_labels = None
depends_on = None

TABLE = "catalog_gold_rates"
PK = "catalog_gold_rates_pkey"


def upgrade():
    op.execute("""
        LOCK TABLE catalog_products, catalog_product_options, catalog_gold_options,
            catalog_gold_rates IN SHARE ROW EXCLUSIVE MODE;
    """)
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (
                SELECT 1 FROM catalog_products p
                WHERE p.status = 'active' AND p.is_gold_karat_priced AND (
                    p.making_charge <> 0 OR p.retail_addition_fixed <> 0
                    OR p.retail_addition_percent <> 0 OR p.retail_addition_per_gram <> 0
                    OR EXISTS (
                        SELECT 1 FROM catalog_gold_rates r WHERE r.basis = 'supplier' AND (
                            EXISTS (SELECT 1 FROM catalog_product_options o WHERE o.product_id = p.id
                                AND o.kind = 'gold_karats' AND o.value = r.karat)
                            OR EXISTS (SELECT 1 FROM catalog_gold_options g WHERE g.product_id = p.id
                                AND g.is_active AND g.karat = r.karat)
                        )
                    )
                )
            ) THEN RAISE EXCEPTION 'Review or unpublish active gold products with supplier-only rates or additional charges before 0023';
            END IF;
        END $$;
    """)
    op.drop_constraint(PK, TABLE, type_="primary")
    op.create_primary_key(PK, TABLE, ["karat", "basis"])
    op.alter_column(TABLE, "basis", server_default=None)
    op.execute("UPDATE catalog_gold_rates SET revision = gen_random_uuid()::text WHERE revision IS NULL")


def downgrade():
    op.execute("""
        DO $$ BEGIN
            IF EXISTS (SELECT karat FROM catalog_gold_rates GROUP BY karat HAVING count(*) > 1)
            THEN RAISE EXCEPTION 'Preserve both rate slots before downgrading';
            END IF;
        END $$;
    """)
    op.drop_constraint(PK, TABLE, type_="primary")
    op.create_primary_key(PK, TABLE, ["karat"])
    op.alter_column(TABLE, "basis", server_default=sa.text("'supplier'"))
