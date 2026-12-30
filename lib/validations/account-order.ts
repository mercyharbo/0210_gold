import { z } from 'zod'
import type { AccountOrder, AccountOrderPage } from '@/types/account'

const money = z.string().regex(/^\d+(\.\d{1,2})?$/)
const nullableText = z.string().nullable()
const fulfilmentStatus = z.enum(['unfulfilled', 'processing', 'shipped', 'delivered'])

const savedBreakdown = z.object({
  currency: z.literal('NGN'),
  karat: z.string(),
  weight_grams: z.string(),
  selling_rate_per_gram: money,
  rate_revision: nullableText.optional(),
  rate_observed_at: nullableText.optional(),
  gold_amount: money,
  making_charge: money,
  retail_fixed: money,
  retail_per_gram_amount: money,
  retail_percentage_amount: money,
  rounding_adjustment: z.string().regex(/^-?\d+(\.\d{1,2})?$/),
  total: z.number(),
})

export const accountOrderSchema = z.object({
  id: z.string().min(1),
  checkout_type: z.enum(['guest', 'signed_in']),
  status: z.enum(['awaiting_payment', 'paid', 'cancelled', 'expired', 'payment_review']),
  review_reason: nullableText,
  items: z.array(z.object({
    product_id: z.string(), name: z.string(), slug: z.string(),
    quantity: z.number().int().positive(), size: nullableText, color: nullableText,
    karat: nullableText, unit_price: money, line_total: money,
    gold_option_id: z.uuid().nullable().optional(), weight_grams: z.string().regex(/^\d+(\.\d{1,3})?$/).nullable().optional(),
    availability_mode: z.enum(['owned_stock', 'supplier']).default('owned_stock'),
    variant_id: z.string().nullable().optional(),
    sku: nullableText.optional(),
    price_breakdown: savedBreakdown.nullish(),
    variant_sku: z.string().nullable().optional(),
    pricing_rate_revision: z.string().nullable().optional(),
  })),
  shipping: z.object({
    name: z.string(), phone: z.string(), address: z.string(), country: z.literal('Nigeria'),
    state: z.string(), local_area: z.string(), locality: nullableText.optional(),
  }),
  subtotal: money,
  delivery: money,
  total: money,
  currency: z.literal('NGN'),
  expires_at: z.string(),
  created_at: z.string(),
  payment_attempts: z.array(z.object({
    id: z.string(), status: z.enum(['initiating', 'pending', 'unknown', 'succeeded', 'failed', 'expired']),
    checkout_id: nullableText, checkout_url: nullableText, expires_at: z.string(),
  })),
  fulfilment_status: fulfilmentStatus,
  carrier: nullableText,
  tracking_reference: nullableText,
  fulfilment_history: z.array(z.object({
    status: fulfilmentStatus, carrier: nullableText, tracking_reference: nullableText, created_at: z.string(),
  })),
  acceptance_status: z.enum(['accepted', 'pending', 'not_required', 'declined']).default('not_required'),
  refund_required: z.boolean().default(false),
  refund_status: z.enum(['manual', 'processing', 'requested', 'submitting', 'failed', 'confirmed', 'review']).nullable().optional(),
}) satisfies z.ZodType<AccountOrder>

export const accountOrderPageSchema = z.object({
  items: z.array(accountOrderSchema.extend({ checkout_type: z.literal('signed_in') })),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive().max(100),
}) satisfies z.ZodType<AccountOrderPage>
