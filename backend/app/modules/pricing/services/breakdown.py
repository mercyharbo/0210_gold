from decimal import Decimal, ROUND_HALF_UP

from app.modules.pricing.schemas.gold import GoldBreakdown

ZERO = Decimal(0)


def gold_total(weight, rate):
    """The approved selling rate already includes all workmanship and margin."""
    return weight * rate


def public_breakdown(product, rates, karat, weight, total):
    if not getattr(product, "show_gold_breakdown", False):
        return None
    metadata = getattr(rates, "details", {}).get(karat)
    if not metadata or metadata.basis != "selling":
        return None
    rate = rates[karat]
    metal = gold_total(weight, rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return GoldBreakdown(
        karat=karat, weight_grams=weight, selling_rate_per_gram=rate,
        rate_revision=metadata.revision, rate_observed_at=metadata.observed_at,
        gold_amount=metal, making_charge=ZERO, retail_fixed=ZERO,
        retail_per_gram_amount=ZERO, retail_percentage_amount=ZERO,
        rounding_adjustment=Decimal(total) - metal, total=total,
    )
