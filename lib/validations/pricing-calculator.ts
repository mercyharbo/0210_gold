import { z } from 'zod'
import type { Estimate } from '@/types/pricing-calculator'

const mode = z.enum(['selling', 'profit', 'discount'])
const status = z.enum(['loss', 'break_even', 'below_target', 'target_met'])
const money = z.string().regex(/^\d+(\.\d{1,2})?$/)
const signed = z.string().regex(/^-?\d+(\.\d{1,2})?$/)
const whole = z.number().int().positive()
const reduction = z.number().int().nonnegative()

export const estimateSchema = z.object({
  currency: z.literal('NGN'), mode, status,
  supplier_cost: money, supplier_rate: money.nullish(), order_costs: money,
  estimated_payment_fee: money, estimated_contribution: signed,
  contribution_percent: signed, target_percent: money,
  proposed_total: whole, break_even: whole, evaluated_total: whole,
  suggested_rate: money.nullish(), current_rate: money.nullish(),
  current: z.object({
    total: whole, fee: money, contribution: signed, percent: signed, status,
  }).nullish(),
  original_price: whole.nullish(), discount: reduction,
  max_break_even_discount: reduction.nullish(), max_target_discount: reduction.nullish(),
  warnings: z.array(z.string()),
}).refine((data) => data.mode === 'selling' || data.original_price != null)
  .refine((data) => data.current == null || data.current_rate != null) satisfies z.ZodType<Estimate>

export const expenses = {
  procurement_transport: 'Supplier transport',
  customs: 'Customs',
  local_transport: 'Local transport',
  packaging: 'Packaging',
  customer_delivery: 'Customer delivery',
  other_order_costs: 'Other expenses',
  contingency: 'Contingency',
} as const

export const defaults = {
  mode: 'selling', source: 'total', supplier_cost: '', karat: '', weight_grams: '',
  supplier_rate: '', supplier_revision: '', workmanship_included: true, workmanship: '',
  procurement_transport: '', customs: '', local_transport: '', packaging: '',
  customer_delivery: '', other_order_costs: '', contingency: '',
  payment_fee_fixed: '', payment_fee_percent: '', payment_fee_cap: '',
  target_contribution_percent: '10', selling_price: '', discountType: 'percent',
  discount_amount: '', discount_percent: '',
} as const

const amount = /^\d{1,14}(\.\d{1,2})?$/
const percent = /^\d{1,2}(\.\d{1,2})?$/
const integer = /^[1-9]\d{0,13}$/
const optionalCost = z.string().refine((v) => !v || amount.test(v), 'Enter a non-negative amount with up to two decimals.')
const positive = (v: string) => amount.test(v) && Number(v) > 0

export const estimateForm = z.object({
  mode, source: z.enum(['total', 'manual', 'saved']),
  supplier_cost: z.string(), karat: z.string(), weight_grams: z.string(),
  supplier_rate: z.string(), supplier_revision: z.string(),
  workmanship_included: z.boolean(), workmanship: z.string(),
  procurement_transport: optionalCost, customs: optionalCost, local_transport: optionalCost,
  packaging: optionalCost, customer_delivery: optionalCost, other_order_costs: optionalCost,
  contingency: optionalCost, payment_fee_fixed: optionalCost, payment_fee_cap: z.string(),
  payment_fee_percent: z.string(), target_contribution_percent: z.string(),
  selling_price: z.string(), discountType: z.enum(['percent', 'amount']),
  discount_amount: z.string(), discount_percent: z.string(),
}).superRefine((v, ctx) => {
  function issue(field: keyof typeof v, message: string) {
    ctx.addIssue({ code: 'custom', path: [field], message })
  }

  if (v.source === 'total') {
    if (!positive(v.supplier_cost)) issue('supplier_cost', 'Enter a positive supplier total with up to two decimals.')
  } else {
    if (!v.karat) issue('karat', 'Select a purity.')
    if (!/^\d{1,9}(\.\d{1,3})?$/.test(v.weight_grams) || !(Number(v.weight_grams) > 0 && Number(v.weight_grams) <= 999999999)) {
      issue('weight_grams', 'Enter a positive weight up to 999999999 g with up to three decimals.')
    }
    if (v.source === 'manual' && !positive(v.supplier_rate)) issue('supplier_rate', 'Enter a positive rate with up to two decimals.')
    if (v.source === 'saved' && !v.supplier_revision) issue('supplier_revision', 'Review and select a saved supplier rate.')
  }

  if (!v.workmanship_included && !positive(v.workmanship)) issue('workmanship', 'Enter the separate workmanship cost.')
  if (v.payment_fee_cap && !positive(v.payment_fee_cap)) issue('payment_fee_cap', 'Enter a positive fee limit or leave blank.')
  if (v.payment_fee_percent && !percent.test(v.payment_fee_percent)) issue('payment_fee_percent', 'Use 0 to 99.99%.')
  if (!percent.test(v.target_contribution_percent)) issue('target_contribution_percent', 'Use 0 to 99.99%.')
  if (Number(v.target_contribution_percent) + Number(v.payment_fee_percent) >= 100) {
    issue('target_contribution_percent', 'The fee and target must total less than 100%.')
  }
  if (v.mode !== 'selling' && !integer.test(v.selling_price)) issue('selling_price', 'Enter a positive whole naira price.')
  if (v.mode !== 'discount') return
  if (v.discountType === 'amount') {
    if (!integer.test(v.discount_amount) || Number(v.discount_amount) >= Number(v.selling_price)) {
      issue('discount_amount', 'Enter a whole naira discount below the price.')
    }
  } else if (!percent.test(v.discount_percent) || !Number(v.discount_percent)) {
    issue('discount_percent', 'Enter a percentage from 0.01 to 99.99.')
  }
})

export type EstimateValues = z.infer<typeof estimateForm>
