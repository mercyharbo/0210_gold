import { procurementLabels } from '@/lib/commerce/order-workflow'
import { z } from 'zod'
import { accountOrderSchema } from './account-order'
import type { AdminOrderPage } from '@/types/admin-orders'

const nullableText = z.string().nullable()
const money = z.string().regex(/^\d+(\.\d{1,2})?$/)

export const decisionNoteSchema = z.object({
  note: z.string().trim().min(1, 'Enter a private note.').max(1000, 'Use up to 1,000 characters.'),
})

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

export const adminOrderSchema = accountOrderSchema.extend({
  created_at: z.iso.datetime({ offset: true }),
  expires_at: z.iso.datetime({ offset: true }),
  procurement_status: z.enum(Object.keys(procurementLabels) as (keyof typeof procurementLabels)[]).nullish(),
  acceptance: z.object({
    id: z.string(),
    actor_id: z.string(),
    created_at: z.iso.datetime({ offset: true }),
    decision: z.enum(['accepted', 'declined']),
    note: z.string(),
  }).nullish(),
  customer_id: nullableText,
  customer_email: z.string(),
  items: z.array(accountOrderSchema.shape.items.element.extend({
    sku: nullableText.optional(),
    price_breakdown: savedBreakdown.nullish(),
    image_url: z.url().nullable().optional().default(null),
    image_alt: nullableText.optional().default(null),
  })),
  payment_attempts: z.array(accountOrderSchema.shape.payment_attempts.element.extend({ expires_at: z.iso.datetime({ offset: true }) })),
  fulfilment_history: z.array(accountOrderSchema.shape.fulfilment_history.element.extend({ actor_id: z.string(), created_at: z.iso.datetime({ offset: true }) })),
  audit: z.array(z.object({
    id: z.string(), kind: z.string(), amount: money.nullable(), currency: nullableText,
    charge_id: nullableText, actor_id: nullableText, created_at: z.iso.datetime({ offset: true }),
  })),
})

export const adminOrderPageSchema = z.object({
  items: z.array(adminOrderSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive().max(100),
}) satisfies z.ZodType<AdminOrderPage>
