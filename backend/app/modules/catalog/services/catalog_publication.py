from sqlalchemy import select
from app.core.errors import AppError
from app.modules.catalog.models.catalog import Product, ProductOption
from app.modules.orders.services.commerce_common import advisory, reject
from app.modules.pricing.services.pricing import calculate_price
from app.modules.pricing.models.gold import GoldPurity
from app.modules.pricing.services.rate_reads import load_rates


def validate_prices(product, rates, karats):
    pricing_field = "gold_options" if getattr(product, "uses_gold_options", False) else "gold_karats"
    if product.is_gold_karat_priced and any(karat not in rates for karat in karats):
        reject("GOLD_RATE_REQUIRED", "Configure rates for every selectable karat before publication.", 422, pricing_field)
    if getattr(product, "show_gold_breakdown", False) and any(
        getattr(getattr(rates, "details", {}).get(karat), "basis", None) != "selling" for karat in karats
    ):
        reject("SELLING_RATE_REQUIRED", "Approve selling rates for every selected purity before publishing a price breakdown.", 422, "show_gold_breakdown")
    if getattr(product, "uses_gold_options", False):
        from types import SimpleNamespace
        choices = [SimpleNamespace(id=str(index), karat=row.karat, weight_grams=row.weight_grams,
            available_stock=1) for index, row in enumerate(product.gold_options)]
        prices = [calculate_price(product, rates, karats, row.karat, choices, row.id) for row in choices]
    else:
        selected = karats if product.is_gold_karat_priced else [None]
        prices = [calculate_price(product, rates, karats, karat) for karat in selected]
    if not prices or any(not price.available or price.amount is None or price.amount <= 0 for price in prices):
        reject("PRICE_REQUIRED", "Every option must have a positive calculated NGN purchase price.", 422,
               "gold_options" if getattr(product, "uses_gold_options", False) else "price")
    if product.pricing_type == "starting_from" and not getattr(product, "uses_gold_options", False) and len({price.amount for price in prices}) < 2:
        reject("VARIABLE_PRICE_REQUIRED", "Starting from requires different calculated option prices.", 422, "pricing_type")


async def publication(session, body):
    await advisory(session, "catalog:gold-pricing")
    if body.is_gold_karat_priced:
        enabled = set((await session.scalars(select(GoldPurity.karat).where(GoldPurity.is_active.is_(True)))).all())
        if any(karat not in enabled for karat in body.gold_karats):
            reject("GOLD_PURITY_DISABLED", "Enable every selected purity before saving this gold product.", 422, "gold_karats")
    if body.status != "active" or getattr(body, "variants", None):
        return
    rates = await load_rates(session)
    validate_prices(body, rates, body.gold_karats)


async def validate_rate_replacement(session, rates):
    await advisory(session, "catalog:gold-pricing")
    products = (await session.scalars(select(Product).where(Product.status == "active",
        Product.is_gold_karat_priced.is_(True)))).all()
    options = (await session.scalars(select(ProductOption).where(ProductOption.product_id.in_([product.id for product in products]),
        ProductOption.kind == "gold_karats"))).all()
    for product in products:
        try:
            if product.uses_gold_options:
                from app.modules.catalog.models.catalog import GoldOption
                product.gold_options = list((await session.scalars(select(GoldOption).where(
                    GoldOption.product_id == product.id, GoldOption.is_active.is_(True)))).all())
            validate_prices(product, rates, [option.value for option in options if option.product_id == product.id])
        except AppError:
            reject("ACTIVE_PRODUCT_RATE_CONFLICT", "These rates would make an active product's pricing invalid. Correct or unpublish the product first.", 409, "rates")
