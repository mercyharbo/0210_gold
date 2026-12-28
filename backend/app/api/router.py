from fastapi import APIRouter

from app.api.routes.health import router as health_router
from app.modules.identity.routes.auth import router as auth_router
from app.modules.identity.routes.authentication import router as authentication_router
from app.modules.identity.routes.auth_google import router as google_router
from app.modules.catalog.routes import catalog
from app.modules.catalog.routes import admin_products
from app.modules.catalog.routes import admin_categories
from app.modules.catalog.routes import admin_banners
from app.modules.catalog.routes import catalog_settings, store_settings
from app.modules.catalog.routes import guides
from app.modules.pricing.routes import gold as gold_pricing
from app.modules.pricing.routes import market
from app.modules.pricing.routes import estimate as pricing_estimate
from app.modules.media.routes import media
from app.modules.checkout.routes import commerce
from app.modules.orders.routes import admin_orders, acceptance
from app.modules.reporting.routes import admin_overview
from app.modules.payments.routes import payment_webhooks, refunds
from app.modules.fulfilment.routes import procurement
from app.modules.inventory.routes import ledger, sale_products, stock
from app.modules.customers.routes import account
from app.modules.reviews.routes import reviews
from app.modules.notifications.routes import notifications
from app.modules.customers.routes import account_operations
from app.modules.identity.routes import admin_access
from app.modules.locations.routes.locations import router as locations_router


def document_permissions(router: APIRouter) -> None:
    """Describe each route's enforced permission from its own dependency, so docs cannot drift."""
    for route in router.routes:
        keys = [key for dependency in getattr(getattr(route, "dependant", None), "dependencies", [])
                for key in getattr(dependency.call, "permissions", ())]
        if keys and "Required permission" not in (route.description or ""):
            route.description = f"{route.description or ''}\n\nRequired permission: {' or '.join(keys)} (super_admin always passes)."
            route.openapi_extra = {**(route.openapi_extra or {}), "x-required-permissions": keys}


api_router = APIRouter()
document_permissions(ledger.router)
api_router.include_router(ledger.router)
document_permissions(stock.router)
api_router.include_router(stock.router)
document_permissions(sale_products.router)
api_router.include_router(sale_products.router)
document_permissions(procurement.router)
api_router.include_router(procurement.router)
document_permissions(refunds.router)
api_router.include_router(refunds.router)
api_router.include_router(locations_router)
api_router.include_router(health_router, tags=["health"])
api_router.include_router(auth_router)
api_router.include_router(authentication_router)
api_router.include_router(google_router)
document_permissions(guides.router)
api_router.include_router(guides.router)
document_permissions(market.router)
api_router.include_router(market.router)
document_permissions(gold_pricing.router)
api_router.include_router(gold_pricing.router)
document_permissions(pricing_estimate.router)
api_router.include_router(pricing_estimate.router)

for module in (catalog, admin_products, admin_categories, admin_banners, catalog_settings, store_settings, media, commerce, admin_orders, acceptance, admin_overview, payment_webhooks):
    document_permissions(module.router)
    api_router.include_router(module.router)

for module in (account, reviews, notifications, account_operations, admin_access):
    document_permissions(module.router)
    api_router.include_router(module.router)
