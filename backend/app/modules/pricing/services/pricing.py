from decimal import Decimal, ROUND_HALF_UP

from app.modules.catalog.models.catalog import Product
from app.modules.catalog.schemas.catalog import PriceData


def calculate_price(product: Product, rates: dict[str, Decimal], karats: list[str], karat: str | None = None,
                    gold_options=None, gold_option_id: str | None = None, weight_grams: int | None = None) -> PriceData:
    if product.pricing_type == "price_on_request":
        return PriceData(amount=None, available=False, reason="PRICE_ON_REQUEST")
    if getattr(product, "uses_gold_options", False):
        choices = [row for row in (gold_options or []) if row.karat in rates and row.available_stock > 0
                   and (karat is None or row.karat == karat) and (gold_option_id is None or row.id == gold_option_id)]
        if not choices:
            return PriceData(amount=None, available=False, reason="GOLD_OPTION_UNAVAILABLE", karat=karat)
        chosen = min(choices, key=lambda row: row.weight_grams * rates[row.karat])
        from app.modules.pricing.services.gold_weights import selected_weight
        amount, karat = selected_weight(chosen, weight_grams) * rates[chosen.karat], chosen.karat
    elif not product.is_gold_karat_priced:
        amount = product.price
    else:
        chosen = karat or next((key for key in karats if key in rates), None)
        if not chosen or chosen not in rates or not product.gold_weight_grams:
            return PriceData(amount=None, available=False, reason="GOLD_RATE_UNAVAILABLE", karat=karat)
        if karat is None:
            chosen = min((key for key in karats if key in rates), key=lambda key: rates[key])
        amount = product.gold_weight_grams * rates[chosen] + product.making_charge
        karat = chosen
    if amount is None:
        return PriceData(amount=None, available=False, reason="PRICE_UNAVAILABLE")
    return PriceData(amount=int(amount.quantize(Decimal("1"), rounding=ROUND_HALF_UP)), available=True, karat=karat)
