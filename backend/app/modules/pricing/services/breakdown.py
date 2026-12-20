from decimal import Decimal, ROUND_HALF_UP

from app.modules.pricing.schemas.gold import GoldBreakdown

ZERO = Decimal(0)


def additions(product, weight, gold_amount):
    fixed = getattr(product, "retail_addition_fixed", None) or ZERO
    per_gram = (getattr(product, "retail_addition_per_gram", None) or ZERO) * weight
    percentage = gold_amount * (getattr(product, "retail_addition_percent", None) or ZERO) / Decimal(100)
    return fixed, per_gram, percentage


def gold_total(product, weight, rate):
    metal = weight * rate
    making = ZERO if getattr(product, "uses_gold_options", False) else product.making_charge
    return metal + making + sum(additions(product, weight, metal), ZERO)


def public_breakdown(product, rates, karat, weight, total):
    if not getattr(product, "show_gold_breakdown", False):
        return None
    metadata = getattr(rates, "details", {}).get(karat)
    if not metadata or metadata.basis != "selling":
        return None
    rate = rates[karat]
    metal = weight * rate
    fixed, per_gram, percentage = additions(product, weight, metal)
    making = ZERO if getattr(product, "uses_gold_options", False) else product.making_charge
    amounts = [value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) for value in
               (metal, making, fixed, per_gram, percentage)]
    return GoldBreakdown(karat=karat, weight_grams=weight, selling_rate_per_gram=rate,
        rate_revision=metadata.revision, rate_observed_at=metadata.observed_at,
        gold_amount=amounts[0], making_charge=amounts[1], retail_fixed=amounts[2],
        retail_per_gram_amount=amounts[3], retail_percentage_amount=amounts[4],
        rounding_adjustment=Decimal(total) - sum(amounts, ZERO), total=total)
