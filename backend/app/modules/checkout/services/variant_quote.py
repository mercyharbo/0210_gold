from app.modules.orders.services.commerce_common import reject


def variant_line(product, choices, line, index):
    field = f"items.{index}.variant_id"
    if not line.variant_id:
        reject("VARIANT_REQUIRED", "Select an available variant for this product.", 422, field)
    choice = next((row for row in choices if row.id == line.variant_id), None)
    if (not choice or line.gold_option_id or line.karat or line.weight_grams is not None
            or (line.size is not None and line.size != choice.size)
            or (line.color is not None and line.color != choice.color)):
        reject("INVALID_VARIANT", "The selected variant does not match this product and options.", 422, field)
    if product.availability_mode == "supplier" and not choice.available:
        reject("SUPPLIER_UNAVAILABLE", "This selection is currently unavailable.", 409, field)
    if product.availability_mode == "owned_stock" and choice.available_stock < line.quantity:
        reject("INSUFFICIENT_STOCK", "Some items no longer have enough stock.", 409, f"items.{index}.quantity")
    return dict(product_id=product.id, name=product.name, slug=product.slug, sku=product.sku,
                availability_mode=product.availability_mode, variant_id=str(choice.id), variant_sku=choice.sku,
                size=choice.size, color=choice.color, karat=None, quantity=line.quantity,
                unit_price=format(choice.price, ".2f"), line_total=format(choice.price * line.quantity, ".2f"))
