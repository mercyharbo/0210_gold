"""Store per-administrator permissions without changing existing access on deploy.

Every profile that is already an admin receives every permission, so enforcement does not lock
anyone out. Super admins need no rows: they implicitly hold every permission. The permission list
is frozen here on purpose; later catalogue additions need their own data migration.
"""
from alembic import op
import sqlalchemy as sa

revision = "0011_admin_permissions"
down_revision = "0010_gold_weight_ranges"
branch_labels = None
depends_on = None

PERMISSIONS_AT_RELEASE = (
    "dashboard.view",
    "products.view", "products.create", "products.edit", "products.delete",
    "categories.view", "categories.create", "categories.edit", "categories.delete",
    "hero_banners.view", "hero_banners.create", "hero_banners.edit", "hero_banners.delete",
    "orders.view", "orders.manage_delivery", "orders.reconcile_payments",
    "customers.view", "customers.view_order_history",
    "reviews.view", "reviews.approve", "reviews.reject",
    "gold_rates.view", "gold_rates.update",
    "settings.view", "settings.update",
)


def upgrade():
    op.create_table(
        "app_profile_permissions",
        sa.Column("profile_id", sa.String(255), nullable=False),
        sa.Column("permission", sa.String(64), nullable=False),
        sa.ForeignKeyConstraint(["profile_id"], ["app_profiles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("profile_id", "permission"),
    )
    op.execute(sa.text(
        "INSERT INTO app_profile_permissions (profile_id, permission) "
        "SELECT profile.id, granted.permission FROM app_profiles AS profile "
        "CROSS JOIN unnest(CAST(:permissions AS varchar[])) AS granted(permission) "
        "WHERE profile.role = 'admin'"
    ).bindparams(permissions=list(PERMISSIONS_AT_RELEASE)))


def downgrade():
    op.drop_table("app_profile_permissions")
