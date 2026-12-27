import type { EstimateBody } from '@/types/pricing-calculator'
import type { EstimateValues } from '@/lib/validations/pricing-calculator'

export function estimatePayload(v: EstimateValues): EstimateBody {
  const body: EstimateBody = {
    mode: v.mode,
    workmanship_included: v.workmanship_included,
    workmanship: v.workmanship_included ? '0' : v.workmanship,
    procurement_transport: v.procurement_transport || '0',
    customs: v.customs || '0',
    local_transport: v.local_transport || '0',
    packaging: v.packaging || '0',
    customer_delivery: v.customer_delivery || '0',
    other_order_costs: v.other_order_costs || '0',
    contingency: v.contingency || '0',
    payment_fee_percent: v.payment_fee_percent || '0',
    payment_fee_fixed: v.payment_fee_fixed || '0',
    payment_fee_cap: v.payment_fee_cap || null,
    target_contribution_percent: v.target_contribution_percent,
  }

  if (v.source === 'total') {
    body.supplier_cost = v.supplier_cost
  } else {
    body.karat = v.karat
    body.weight_grams = v.weight_grams
    if (v.source === 'manual') body.supplier_rate = v.supplier_rate
    else body.supplier_revision = v.supplier_revision
  }
  if (v.mode !== 'selling') body.selling_price = Number(v.selling_price)
  if (v.mode === 'discount') {
    if (v.discountType === 'percent') body.discount_percent = v.discount_percent
    else body.discount_amount = Number(v.discount_amount)
  }
  return body
}
