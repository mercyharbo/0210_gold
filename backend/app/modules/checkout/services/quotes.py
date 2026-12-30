from collections import defaultdict
from datetime import timedelta
from decimal import Decimal
from sqlalchemy import select
from app.core.errors import AppError
from app.modules.catalog.models.catalog import Category, Product, ProductOption, StoreSettings
from app.modules.orders.models.commerce import Quote
from app.modules.catalog.services.variants import read_variants
from app.modules.checkout.services.variant_quote import variant_line
from app.modules.catalog.services.store_settings import delivery_fee, public_settings
from app.modules.checkout.schemas.checkout import QuoteBody, QuoteData
from app.modules.orders.services.commerce_common import now, reject
from app.modules.inventory.services.inventory import held_quantity
from app.modules.pricing.services.pricing import calculate_price
from app.modules.pricing.services.gold_weights import selected_weight
from app.modules.pricing.services.rate_reads import load_rates


async def price_cart(session, body: QuoteBody, products=None):
    ids = [str(line.product_id) for line in body.items]
    if products is None:
        products = {row.id: row for row in (await session.scalars(select(Product).where(Product.id.in_(ids)))).all()}
    categories = {row.id: row for row in (await session.scalars(select(Category).where(
        Category.id.in_({row.category_id for row in products.values()})))).all()}
    options = (await session.scalars(select(ProductOption).where(ProductOption.product_id.in_(ids)))).all()
    rates = await load_rates(session)
    quantities = defaultdict(int)
    stock_rows = defaultdict(list)
    from app.modules.catalog.services.gold_options import read_options
    gold = await read_options(session, [row.id for row in products.values() if row.uses_gold_options])
    variants = await read_variants(session, products.values())
    lines = []
    for index, line in enumerate(body.items):
        product = products.get(str(line.product_id))
        if not product or product.status != "active" or not categories[product.category_id].is_active:
            reject("PRODUCT_UNAVAILABLE", "This product is no longer available.", 422, f"items.{index}.product_id")
        if getattr(product, "variant_revision", 0) or line.variant_id:
            lines.append(variant_line(product, variants[product.id], line, index))
            quantities[(product.id, str(line.variant_id))] += line.quantity
            continue
        selected = next((option for option in gold if option.id == str(line.gold_option_id) and option.product_id == product.id), None)
        if product.uses_gold_options and (not selected or (line.karat and selected.karat != line.karat)):
            reject("GOLD_OPTION_REQUIRED", "Re-select an available carat and weight from this product's page.", 422, f"items.{index}.gold_option_id")
        if not product.uses_gold_options and line.gold_option_id:
            reject("INVALID_GOLD_OPTION", "This product does not use weight options.", 422, f"items.{index}.gold_option_id")
        chosen_karat = selected.karat if selected else line.karat
        grams = selected_weight(selected, line.weight_grams, required=True, field=f"items.{index}.weight_grams")
        allowed = {field: [option.value for option in options if option.product_id == product.id and option.kind == field]
                   for field in ("sizes", "colors", "gold_karats")}
        for key, field in (("size", "sizes"), ("color", "colors"), ("karat", "gold_karats")):
            value = chosen_karat if key == "karat" else getattr(line, key)
            if (allowed[field] and value not in allowed[field]) or (not allowed[field] and value is not None):
                reject("INVALID_OPTION", "Select an available product option.", 422, f"items.{index}.{key}")
        price = calculate_price(product, rates, allowed["gold_karats"], chosen_karat, gold, selected.id if selected else None, line.weight_grams)
        if not price.available or price.amount is None or price.amount <= 0:
            reject("PRICE_UNAVAILABLE", "This product cannot be purchased at present.", 422, f"items.{index}.product_id")
        inventory_key = (product.id, selected.id) if selected else product.id
        quantities[inventory_key] += line.quantity
        stock_rows[inventory_key].append(index)
        unit = Decimal(price.amount).quantize(Decimal("0.01"))
        lines.append({"availability_mode": product.availability_mode, "product_id": product.id, "sku": product.sku, "name": product.name, "slug": product.slug,
                      "quantity": line.quantity, "size": line.size, "color": line.color, "karat": chosen_karat,
                      "unit_price": str(unit), "line_total": str(unit * line.quantity)})
        if selected:
            lines[-1].update(gold_option_id=selected.id, weight_grams=format(grams, "f"))
        elif product.availability_mode == "supplier" and chosen_karat and product.gold_weight_grams:
            lines[-1]["weight_grams"] = format(product.gold_weight_grams, "f")
        if getattr(price, "breakdown", None) is not None:
            lines[-1]["price_breakdown"] = price.breakdown.model_dump(mode="json")
        metadata = rates.details.get(getattr(price, "karat", None))
        if metadata is not None:
            lines[-1]["pricing_rate_revision"] = metadata.revision
    for identifier, quantity in quantities.items():
        product_id = identifier[0] if isinstance(identifier, tuple) else identifier
        if getattr(products[product_id], "variant_revision", 0):
            continue
        if products[product_id].availability_mode == "supplier":
            if not products[product_id].supplier_available:
                message = "This selection is currently unavailable."
                raise AppError(code="SUPPLIER_UNAVAILABLE", message=message, status_code=409,
                               field_errors={f"items.{i}.product_id": [message] for i, row in enumerate(body.items)
                                             if str(row.product_id) == product_id})
            continue
        available = next(row.available_stock for row in gold if row.id == identifier[1]) if isinstance(identifier, tuple) else products[product_id].stock - await held_quantity(session, product_id)
        if quantity > available:
            indexes = stock_rows[identifier]
            message = ("Reduce the combined quantity of these selections." if len(indexes) > 1
                       else "Some items no longer have enough stock.")
            raise AppError(code="INSUFFICIENT_STOCK", message=message, status_code=409,
                           field_errors={f"items.{i}.quantity": [message] for i in indexes})
    subtotal = sum((Decimal(line["line_total"]) for line in lines), Decimal(0))
    if subtotal > Decimal("9999999999999999.99"):
        reject("ORDER_TOTAL_TOO_LARGE", "Reduce the quantities in this order.", 422, "items")
    if not hasattr(body, "shipping"):
        return {"items": lines, "subtotal": format(subtotal, ".2f"), "currency": "NGN", "delivery": None, "total": None}, quantities
    row = await session.get(StoreSettings, 1)
    settings = public_settings(row)
    delivery = delivery_fee(settings, subtotal)
    if subtotal + delivery > Decimal("9999999999999999.99"):
        reject("ORDER_TOTAL_TOO_LARGE", "Reduce the quantities in this order.", 422, "items")
    return {"items": lines, "shipping": body.shipping.model_dump(), "subtotal": format(subtotal, '.2f'),
            "delivery": format(delivery, '.2f'), "total": format(subtotal + delivery, '.2f'), "currency": "NGN"}, quantities


async def create_quote(session, customer_id, body):
    from app.modules.checkout.services.checkout_owner import CheckoutOwner
    owner = customer_id if isinstance(customer_id, CheckoutOwner) else CheckoutOwner(customer_id, None)
    snapshot, _ = await price_cart(session, body)
    quote = Quote(customer_id=owner.customer_id, guest_session_id=owner.guest_session_id, request=body.model_dump(mode="json"), snapshot=snapshot,
                  expires_at=now() + timedelta(minutes=5))
    session.add(quote)
    await session.commit()
    return QuoteData(id=quote.id, expires_at=quote.expires_at, checkout_type=owner.checkout_type, **snapshot)
