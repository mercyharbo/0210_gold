"""Rename only the original default store name; preserve other settings."""

from alembic import op
import sqlalchemy as sa

revision = "0007_store_brand"
down_revision = "0006_auth_sessions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    settings = sa.table(
        "catalog_settings",
        sa.column("id", sa.Integer),
        sa.column("values", sa.JSON),
        sa.column("updated_at", sa.DateTime(timezone=True)),
    )
    connection = op.get_bind()
    values = connection.execute(
        sa.select(settings.c["values"]).where(settings.c.id == 1).with_for_update()
    ).scalar_one_or_none()

    if not isinstance(values, dict) or values.get("store_name") != "FM LUXE":
        return

    connection.execute(
        settings.update().where(settings.c.id == 1).values({
            "values": {**values, "store_name": "0210 Gold"},
            "updated_at": sa.func.now(),
        })
    )


def downgrade() -> None:
    # A data-only rename cannot distinguish migrated from subsequently edited names.
    # Keep the brand rather than overwrite later administrator choices on rollback.
    pass
