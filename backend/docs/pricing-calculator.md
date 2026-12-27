# F12 private pricing calculator

Open Gold pricing → Pricing calculator as a super admin. POST `/v1/admin/gold-pricing/estimate` uses the existing session and CSRF protections. A staff grant of gold_rates.update alone cannot authorize estimates. See estimateGoldOrderCosts in OpenAPI for JSON examples. No migration, external feed, payment operation, saved scenario or price activation is involved.

## Inputs

- Use one total supplier quote, or grams (up to three decimal places) and an enabled karat. For gold by weight provide a manual supplier rate or the supplier revision selected from the private gold rates response. Both rates are NGN per gram of that alloy. Do not adjust again for purity.
- A missing, expired or replaced saved rate requires review (409). A missing observation time or a quote older than 24 hours gives a reminder. A missing or expired selling rate omits the comparison. It never substitutes for supplier cost.
- Workmanship defaults to included. Enter it separately only when the supplier bills it separately. Add transport, customs, packaging, delivery, other costs and contingency once. The calculation assumes no shipping income. With a delivery expense, the checkout warning uses the evaluated subtotal alone and the store’s current local fee and free shipping threshold. Other cart items may change the checkout result.
- Costs and rates use up to two decimal places. Money is NGN. Fees default to zero. Supply actual fee terms for the scenario. The optional cap applies to the combined percentage and fixed fee. Tiered fees and taxes are not inferred.
- The editable 10% starting target measures contribution as a share of the sale after supplied costs and fees. The market review markup uses cost as its denominator. The calculator does not stack those percentages or add product premiums to selling rates.

## Outputs

Selling mode finds the lowest positive whole naira price meeting the target. Break-even uses the same calculation with a zero target. Profit mode evaluates a whole naira selling price. Discount mode takes one reduction from that original price, either whole naira or a percentage. The remaining price rounds half up to whole naira. The fee is recalculated on that price and rounded half up to kobo before the cap. Discount room uses the original price and floors at zero when already below the indicated threshold.

A weighted quote rounds supplier cost half up to kobo. The target rate per gram rounds upward to kobo for the selected weight only. The comparison uses the existing all-inclusive selling rate times the weight, rounded like storefront pricing. Recalculate when rates change. Estimates are snapshots and exclude any overhead or tax omitted from the inputs.
