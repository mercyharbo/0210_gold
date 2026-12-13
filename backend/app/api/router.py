from fastapi import APIRouter

from app.api.routes.health import router as health_router
from app.api.routes.auth import router as auth_router
from app.api.routes.authentication import router as authentication_router
from app.api.routes.auth_google import router as google_router
from app.api.routes import catalog, admin_products, admin_categories, admin_banners, catalog_settings, media
from app.api.routes import commerce, admin_orders, admin_overview, payment_webhooks
from app.api.routes import account, reviews, notifications, account_operations, admin_access
from app.api.routes.locations import router as locations_router


def document_permissions(router: APIRouter) -> None:
    """Describe each route's enforced permission from its own dependency, so docs cannot drift."""
    for route in router.routes:
        keys = [key for dependency in getattr(getattr(route, "dependant", None), "dependencies", [])
                for key in getattr(dependency.call, "permissions", ())]
        if keys and "Required permission" not in (route.description or ""):
            route.description = f"{route.description or ''}\n\nRequired permission: {' or '.join(keys)} (super_admin always passes)."
            route.openapi_extra = {**(route.openapi_extra or {}), "x-required-permissions": keys}


api_router = APIRouter()
api_router.include_router(locations_router)
api_router.include_router(health_router, tags=["health"])
api_router.include_router(auth_router)
api_router.include_router(authentication_router)
api_router.include_router(google_router)

for module in (catalog, admin_products, admin_categories, admin_banners, catalog_settings, media, commerce, admin_orders, admin_overview, payment_webhooks):
    document_permissions(module.router)
    api_router.include_router(module.router)

for module in (account, reviews, notifications, account_operations, admin_access):
    document_permissions(module.router)
    api_router.include_router(module.router)

