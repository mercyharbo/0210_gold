"""Versioned manual gold rates, explicit purity configuration and zero-default retail additions."""
from uuid import uuid4
from alembic import op
import sqlalchemy as sa

revision = "0013_gold_pricing"
down_revision = "0012_catalog_content_skus"
branch_labels = None
depends_on = None
KARAT_CHECK = "karat IN (" + ",".join(f"'{number}k'" for number in range(1, 25)) + ")"


def upgrade():
    op.create_table("catalog_gold_purities",
        sa.Column("karat", sa.String(3), primary_key=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.CheckConstraint(KARAT_CHECK, name="purity_label"))
    op.bulk_insert(sa.table("catalog_gold_purities", sa.column("karat", sa.String()), sa.column("is_active", sa.Boolean())),
                   [{"karat": karat, "is_active": True} for karat in ("18k", "22k", "24k")])
    op.create_table("catalog_gold_rate_versions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("karat", sa.String(3), nullable=False),
        sa.Column("rate", sa.Numeric(16, 2)),
        sa.Column("basis", sa.String(10), nullable=False),
        sa.Column("source_label", sa.String(200), nullable=False),
        sa.Column("observed_at", sa.DateTime(timezone=True)),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("actor_id", sa.String(255), sa.ForeignKey("app_profiles.id", ondelete="SET NULL")),
        sa.Column("action", sa.String(10), nullable=False),
        sa.CheckConstraint("rate IS NULL OR rate > 0", name="rate_version_positive"),
        sa.CheckConstraint("basis IN ('supplier','selling')", name="rate_version_basis"),
        sa.CheckConstraint("(action = 'set' AND rate IS NOT NULL) OR (action = 'removed' AND rate IS NULL)", name="rate_version_action"))
    op.create_index("ix_gold_rate_versions_history", "catalog_gold_rate_versions", ["recorded_at", "id"])
    op.create_index("ix_gold_rate_versions_karat", "catalog_gold_rate_versions", ["karat", "recorded_at"])
    op.drop_constraint("catalog_gold_options_karat_check", "catalog_gold_options", type_="check")
    op.create_check_constraint("gold_option_karat_label", "catalog_gold_options", KARAT_CHECK)
    op.drop_constraint("catalog_gold_rates_karat_check", "catalog_gold_rates", type_="check")
    op.create_check_constraint("gold_rate_karat_label", "catalog_gold_rates", KARAT_CHECK)
    op.add_column("catalog_gold_rates", sa.Column("revision", sa.String(36)))
    op.add_column("catalog_gold_rates", sa.Column("basis", sa.String(10), nullable=False, server_default="supplier"))
    op.add_column("catalog_gold_rates", sa.Column("source_label", sa.String(200), nullable=False, server_default="Legacy manual rate"))
    op.add_column("catalog_gold_rates", sa.Column("observed_at", sa.DateTime(timezone=True)))
    op.create_check_constraint("gold_rate_basis", "catalog_gold_rates", "basis IN ('supplier','selling')")
    connection = op.get_bind()
    for karat in ("18k", "22k", "24k"):
        connection.execute(sa.text("UPDATE catalog_gold_rates SET revision=:revision WHERE karat=:karat").bindparams(
            sa.bindparam("revision", type_=sa.String()), sa.bindparam("karat", type_=sa.String())),
            {"revision": str(uuid4()), "karat": karat})
    connection.execute(sa.text("""
        INSERT INTO catalog_gold_rate_versions (id,karat,rate,basis,source_label,action)
        SELECT revision,karat,rate,basis,source_label,'set' FROM catalog_gold_rates
    """))
    for name, precision in (("retail_addition_fixed", 16), ("retail_addition_per_gram", 16), ("retail_addition_percent", 5)):
        op.add_column("catalog_products", sa.Column(name, sa.Numeric(precision, 2), nullable=False, server_default="0"))
    op.add_column("catalog_products", sa.Column("show_gold_breakdown", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.create_check_constraint("gold_retail_additions", "catalog_products",
        "retail_addition_fixed >= 0 AND retail_addition_per_gram >= 0 AND retail_addition_percent BETWEEN 0 AND 100")


def downgrade():
    if op.get_bind().execute(sa.text("""
        SELECT EXISTS(SELECT 1 FROM catalog_gold_rate_versions)
        OR EXISTS(SELECT 1 FROM catalog_gold_purities WHERE karat NOT IN ('18k','22k','24k') OR NOT is_active)
        OR EXISTS(SELECT 1 FROM catalog_products WHERE retail_addition_fixed <> 0 OR retail_addition_per_gram <> 0
            OR retail_addition_percent <> 0 OR show_gold_breakdown)
        OR EXISTS(SELECT 1 FROM catalog_gold_options WHERE karat NOT IN ('18k','22k','24k'))
        OR EXISTS(SELECT 1 FROM catalog_gold_rates WHERE karat NOT IN ('18k','22k','24k'))
    """)).scalar():
        raise RuntimeError("Gold pricing history or configuration exists; downgrade requires an explicitly reviewed data migration.")
    op.drop_constraint("gold_retail_additions", "catalog_products", type_="check")
    for name in ("retail_addition_fixed", "retail_addition_per_gram", "retail_addition_percent", "show_gold_breakdown"):
        op.drop_column("catalog_products", name)
    op.drop_constraint("gold_rate_basis", "catalog_gold_rates", type_="check")
    for name in ("revision", "basis", "source_label", "observed_at"):
        op.drop_column("catalog_gold_rates", name)
    for table, constraint in (("catalog_gold_rates", "gold_rate_karat_label"), ("catalog_gold_options", "gold_option_karat_label")):
        op.drop_constraint(constraint, table, type_="check")
        op.create_check_constraint(f"{table}_karat_check", table, "karat IN ('18k','22k','24k')")
    op.drop_table("catalog_gold_rate_versions")
    op.drop_table("catalog_gold_purities")
