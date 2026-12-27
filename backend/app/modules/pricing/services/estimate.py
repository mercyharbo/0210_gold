from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP

from app.core.errors import AppError
from app.modules.pricing.schemas.estimate import CostEstimateData, PriceOutcome
from app.modules.pricing.services.breakdown import gold_total

CENT = Decimal("0.01")
LIMIT = 99999999999999
EXPENSES = ("workmanship", "procurement_transport", "customs", "local_transport", "packaging",
            "customer_delivery", "other_order_costs", "contingency")


def invalid(field, message):
    raise AppError(code="INVALID_ESTIMATE", status_code=422, message=message, field_errors={field: [message]})


def fee_for(body, total):
    amount = (Decimal(total) * body.payment_fee_percent / 100 + body.payment_fee_fixed).quantize(CENT, rounding=ROUND_HALF_UP)
    return min(amount, body.payment_fee_cap) if body.payment_fee_cap else amount


def threshold(body, costs, target):
    # Start at the earliest possible whole naira after allowing half a kobo of fee rounding.
    fraction = target / 100
    floor = (costs + body.payment_fee_fixed - CENT / 2) / (1 - fraction - body.payment_fee_percent / 100)
    if body.payment_fee_cap:
        floor = min(floor, (costs + body.payment_fee_cap) / (1 - fraction))
    total = max(1, int(floor.to_integral_value(rounding=ROUND_CEILING)))
    while total <= LIMIT:
        if total - costs - fee_for(body, total) >= total * fraction:
            return total
        total += 1
    invalid("target_contribution_percent", "The required selling total exceeds the calculator limit.")


def outcome(body, costs, total):
    fee = fee_for(body, total)
    contribution = total - costs - fee
    status = "target_met"
    if contribution < 0:
        status = "loss"
    elif not contribution:
        status = "break_even"
    elif contribution < Decimal(total) * body.target_contribution_percent / 100:
        status = "below_target"
    return PriceOutcome(total=total, fee=fee, contribution=contribution, status=status,
                        percent=(100 * contribution / total).quantize(CENT, rounding=ROUND_HALF_UP))


def estimate_costs(body, *, saved_rate=None, current_rate=None, warnings=()):
    notes = list(warnings)
    rate = body.supplier_rate or saved_rate
    supplier = body.supplier_cost
    if body.karat:
        supplier = gold_total(body.weight_grams, rate).quantize(CENT, rounding=ROUND_HALF_UP)
        if not 0 < supplier <= LIMIT:
            invalid("weight_grams", "The calculated supplier cost is outside the supported range.")
    costs = supplier + sum(getattr(body, field) for field in EXPENSES)
    minimum = threshold(body, costs, Decimal(0))
    target = threshold(body, costs, body.target_contribution_percent)
    total = body.selling_price or target
    if body.mode == "discount":
        if body.discount_amount:
            total -= body.discount_amount
        else:
            total = int((Decimal(total) * (1 - body.discount_percent / 100)).quantize(1, rounding=ROUND_HALF_UP))
            if total <= 0 or total == body.selling_price:
                invalid("discount_percent", "Choose a discount that reduces the price and leaves at least one naira.")
    result = outcome(body, costs, total)
    if result.status == "loss":
        notes.append("This discount creates a loss." if body.mode == "discount" else "This price produces a loss.")
    elif result.status == "break_even":
        notes.append("This price only covers the entered expenses and fees.")
    elif result.status == "below_target":
        notes.append("This price falls below your target contribution.")
    suggested = current = None
    if body.karat:
        suggested = (Decimal(target) / body.weight_grams).quantize(CENT, rounding=ROUND_CEILING)
        if suggested >= 10**14:
            invalid("weight_grams", "The suggested per-gram rate exceeds the supported range.")
        if current_rate:
            price = int(gold_total(body.weight_grams, current_rate).quantize(1, rounding=ROUND_HALF_UP))
            if 0 < price <= LIMIT:
                current = outcome(body, costs, price)
        if current is None:
            notes.append("No usable current selling price is available for this comparison.")
    return CostEstimateData(
        mode=body.mode, supplier_cost=supplier, supplier_rate=rate, order_costs=costs,
        estimated_payment_fee=result.fee, proposed_total=target, evaluated_total=total,
        estimated_contribution=result.contribution, contribution_percent=result.percent,
        status=result.status, target_percent=body.target_contribution_percent, break_even=minimum,
        original_price=body.selling_price, discount=body.selling_price - total if body.selling_price else 0,
        max_break_even_discount=max(0, body.selling_price - minimum) if body.selling_price else None,
        max_target_discount=max(0, body.selling_price - target) if body.selling_price else None,
        suggested_rate=suggested, current_rate=current_rate, current=current, warnings=notes,
    )
