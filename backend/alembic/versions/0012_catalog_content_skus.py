"""Add structured catalog content and stable family SKU allocation; preserve legacy data."""
from alembic import op
import sqlalchemy as sa

revision = "0012_catalog_content_skus"
down_revision = "0011_admin_permissions"
branch_labels = None
depends_on = None

# Frozen migration data, deliberately independent of future application mappings.
FAMILIES = {
    "BR": ["bracelet", "bracelets"], "NC": ["necklace", "necklaces"],
    "ER": ["earring", "earrings"], "RG": ["ring", "rings"],
    "PD": ["pendant", "pendants"], "AN": ["anklet", "anklets"],
    "WT": ["wristwatch", "wristwatches", "watch", "watches"],
    "JS": ["jewellery-set", "jewellery-sets", "jewelry-set", "jewelry-sets"],
    "SH": ["shoe", "shoes"], "BG": ["bag", "bags"], "TS": ["t-shirt", "t-shirts"],
}


def upgrade():
    op.create_table("catalog_product_guides",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("kind", sa.String(10), nullable=False),
        sa.Column("title", sa.String(150), nullable=False),
        sa.Column("content_markdown", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("kind IN ('care', 'sizing')", name="guide_kind"))
    op.create_table("catalog_sku_counters",
        sa.Column("code", sa.String(4), primary_key=True),
        sa.Column("last_value", sa.BigInteger(), nullable=False),
        sa.CheckConstraint("last_value > 0", name="sku_counter_positive"))
    op.add_column("catalog_categories", sa.Column("sku_code", sa.String(4)))
    additions = [
        sa.Column("sku", sa.String(40)),
        sa.Column("product_type", sa.String(20), nullable=False, server_default="other"),
        sa.Column("audiences", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("short_description", sa.String(500), nullable=False, server_default=""),
        sa.Column("extended_description_markdown", sa.Text(), nullable=False, server_default=""),
        sa.Column("key_highlights", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("material", sa.String(300)),
        sa.Column("length_mm", sa.Numeric(12, 3)), sa.Column("width_mm", sa.Numeric(12, 3)),
        sa.Column("height_mm", sa.Numeric(12, 3)), sa.Column("authenticity_information", sa.Text()),
        sa.Column("care_guide_id", sa.String(36)), sa.Column("size_guide_id", sa.String(36)),
    ]
    for column in additions:
        op.add_column("catalog_products", column)
    op.create_unique_constraint("catalog_products_sku_key", "catalog_products", ["sku"])
    for field in ("care_guide_id", "size_guide_id"):
        op.create_foreign_key(f"catalog_products_{field}_fkey", "catalog_products", "catalog_product_guides",
                              [field], ["id"], ondelete="RESTRICT")
    op.create_check_constraint("product_type", "catalog_products",
                               "product_type IN ('jewellery','clothing','footwear','bag','accessory','other')")
    op.create_check_constraint("product_dimensions", "catalog_products",
        "(length_mm IS NULL OR length_mm > 0) AND (width_mm IS NULL OR width_mm > 0) AND (height_mm IS NULL OR height_mm > 0)")
    op.create_table("catalog_related_products",
        sa.Column("product_id", sa.String(36), sa.ForeignKey("catalog_products.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("related_product_id", sa.String(36), sa.ForeignKey("catalog_products.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.CheckConstraint("product_id <> related_product_id", name="related_not_self"),
        sa.CheckConstraint("position >= 0", name="related_position"))
    op.create_index("ix_catalog_related_products_related_product_id", "catalog_related_products", ["related_product_id"])
    connection = op.get_bind()
    for code, names in FAMILIES.items():
        statement = sa.text("UPDATE catalog_categories SET sku_code = :code WHERE sku_code IS NULL "
                            "AND (slug IN :names OR replace(lower(name), ' ', '-') IN :names)")
        statement = statement.bindparams(sa.bindparam("names", expanding=True, type_=sa.String()),
                                          sa.bindparam("code", type_=sa.String()))
        connection.execute(statement, {"code": code, "names": names})
    connection.execute(sa.text("""
        WITH numbered AS (
            SELECT p.id, c.sku_code, row_number() OVER (
                PARTITION BY c.sku_code ORDER BY p.created_at, p.id) AS number
            FROM catalog_products p JOIN catalog_categories c ON c.id = p.category_id
            WHERE c.sku_code IS NOT NULL
        ) UPDATE catalog_products p SET sku = '0210-' || n.sku_code || '-' ||
            lpad(n.number::text, greatest(4, length(n.number::text)), '0')
          FROM numbered n WHERE p.id = n.id
    """))
    connection.execute(sa.text("""
        INSERT INTO catalog_sku_counters (code, last_value)
        SELECT c.sku_code, count(*) FROM catalog_products p
        JOIN catalog_categories c ON c.id = p.category_id
        WHERE c.sku_code IS NOT NULL GROUP BY c.sku_code
    """))


def downgrade():
    # Never silently discard assigned identifiers or authored content.
    connection = op.get_bind()
    used = connection.execute(sa.text("""
        SELECT EXISTS (SELECT 1 FROM catalog_products WHERE sku IS NOT NULL
            OR short_description <> '' OR extended_description_markdown <> ''
            OR product_type <> 'other' OR audiences::text <> '[]' OR key_highlights::text <> '[]'
            OR material IS NOT NULL OR authenticity_information IS NOT NULL
            OR length_mm IS NOT NULL OR width_mm IS NOT NULL OR height_mm IS NOT NULL
            OR care_guide_id IS NOT NULL OR size_guide_id IS NOT NULL)
        OR EXISTS (SELECT 1 FROM catalog_product_guides)
        OR EXISTS (SELECT 1 FROM catalog_related_products)
        OR EXISTS (SELECT 1 FROM catalog_sku_counters)
        OR EXISTS (SELECT 1 FROM catalog_categories WHERE sku_code IS NOT NULL)
    """)).scalar()
    if used:
        raise RuntimeError("Catalog content or SKU configuration exists; downgrade requires an explicitly reviewed data migration.")
    op.drop_table("catalog_related_products")
    for field in ("care_guide_id", "size_guide_id"):
        op.drop_constraint(f"catalog_products_{field}_fkey", "catalog_products", type_="foreignkey")
    op.drop_constraint("catalog_products_sku_key", "catalog_products", type_="unique")
    for name in ("product_type", "product_dimensions"):
        op.drop_constraint(name, "catalog_products", type_="check")
    for name in ("sku", "product_type", "audiences", "short_description", "extended_description_markdown",
                 "key_highlights", "material", "length_mm", "width_mm", "height_mm", "authenticity_information",
                 "care_guide_id", "size_guide_id"):
        op.drop_column("catalog_products", name)
    op.drop_column("catalog_categories", "sku_code")
    op.drop_table("catalog_sku_counters")
    op.drop_table("catalog_product_guides")
