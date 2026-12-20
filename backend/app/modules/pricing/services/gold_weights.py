from decimal import Decimal
from app.modules.orders.services.commerce_common import reject


def selected_weight(option, weight, *, required=False, field="weight_grams"):
    maximum = getattr(option, "max_weight_grams", None) if option else None
    if maximum is None:
        if weight is not None:
            reject("INVALID_WEIGHT", "This product uses a saved exact weight. Select its available option again.", 422, field)
        return option.weight_grams if option else None
    if weight is None and not required:
        return Decimal(1)
    if weight is None:
        reject("INVALID_WEIGHT", "Re-select this piece's weight on its product page.", 422, field)
    if type(weight) is not int or not 1 <= weight <= maximum:
        reject("INVALID_WEIGHT", f"Choose a whole weight from 1 to {maximum} grams.", 422, field)
    return Decimal(weight)
