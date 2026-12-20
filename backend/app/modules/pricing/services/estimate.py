from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP

from app.modules.pricing.schemas.estimate import CostEstimateData


def estimate_costs(body):
    costs = sum((getattr(body, name) for name in (
        "supplier_cost", "procurement_transport", "packaging", "customer_delivery", "other_order_costs", "contingency"
    )), Decimal(0))
    fee_fraction = body.payment_fee_percent / 100
    contribution_fraction = body.target_contribution_percent / 100
    total = int(((costs + body.payment_fee_fixed) / (1 - fee_fraction - contribution_fraction))
                .quantize(Decimal(1), rounding=ROUND_CEILING))
    while True:
        fee = (Decimal(total) * fee_fraction + body.payment_fee_fixed).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        contribution = Decimal(total) - costs - fee
        if contribution >= Decimal(total) * contribution_fraction:
            break
        total += 1
    percent = (100 * contribution / total).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if total else Decimal(0)
    return CostEstimateData(order_costs=costs, estimated_payment_fee=fee, proposed_total=total,
                            estimated_contribution=contribution, contribution_percent=percent)
