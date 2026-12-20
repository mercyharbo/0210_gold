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
    valid = type(weight) is int or isinstance(weight, Decimal)
    if not valid or not Decimal(weight).is_finite() or not 1 <= weight <= maximum or Decimal(weight).normalize().as_tuple().exponent < -3:
        reject("INVALID_WEIGHT", f"Choose a weight from 1 to {maximum} grams with up to three decimal places.", 422, field)
    return Decimal(weight)
