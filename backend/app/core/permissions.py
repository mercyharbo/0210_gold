"""Administrator permission catalogue: the single source of truth for permission keys.

Keys combine a module and an action with a dot, for example ``products.edit``. Super admins
implicitly hold every key; customers hold none; admins hold the keys stored for their profile.
"""
from typing import Literal

CATALOG_ACTIONS = ("view", "create", "edit", "delete")

MODULE_ACTIONS: dict[str, tuple[str, ...]] = {
    "dashboard": ("view",),
    "products": CATALOG_ACTIONS,
    "inventory": ("view", "record_sales", "adjust", "reports"),
    "categories": CATALOG_ACTIONS,
    "hero_banners": CATALOG_ACTIONS,
    "orders": ("view", "manage_delivery", "reconcile_payments", "manage_refunds", "manage_procurement"),
    "customers": ("view", "view_order_history"),
    "reviews": ("view", "approve", "reject"),
    "gold_rates": ("view", "update"),
    "settings": ("view", "update"),
}

PERMISSIONS: tuple[str, ...] = tuple(
    f"{module}.{action}" for module, actions in MODULE_ACTIONS.items() for action in actions
)
ALL_PERMISSIONS = frozenset(PERMISSIONS)

# Literal accepts a tuple subscript, so OpenAPI lists every allowed key as an enum value.
Permission = Literal[PERMISSIONS]  # type: ignore[valid-type]


def ordered(permissions) -> list[str]:
    """Return known permissions in catalogue order so responses are stable."""
    granted = set(permissions)
    return [key for key in PERMISSIONS if key in granted]
