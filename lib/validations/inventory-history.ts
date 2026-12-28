import { z } from 'zod'
import { kinds, type Channel, type Entry, type MovementPage } from '@/lib/admin/inventory-history'
import { reasons } from '@/lib/admin/stock-adjustment'

const count = z.number().int().nonnegative()
const money = z.string().regex(/^\d+(\.\d{1,2})?$/)
const label = z.string().nullish()

const entry: z.ZodType<Entry> = z.object({
  id: z.uuid(),
  product_id: z.uuid(),
  sale_id: z.uuid().nullish(),
  order_id: z.uuid().nullish(),
  gold_option_id: z.uuid().nullish(),
  variant_id: z.uuid().nullish(),
  product_name: label,
  sku: label,
  variant_sku: label,
  karat: label,
  weight_grams: z.string().regex(/^\d+(\.\d+)?$/).nullish(),
  max_weight_grams: count.positive().nullish(),
  actor_name: label,
  actor_id: label,
  sale_reference: label,
  kind: z.enum(Object.keys(kinds) as Entry['kind'][]),
  stock_before: count,
  stock_after: count,
  amount: money,
  receipt: label,
  reason_code: z.enum(Object.keys(reasons) as (keyof typeof reasons)[]).nullish(),
  reason: z.string(),
  created_at: z.iso.datetime({ offset: true }),
})

export const movementSchema: z.ZodType<MovementPage> = z.object({
  items: z.array(entry),
  total: count,
  page: count.positive(),
  page_size: count.positive(),
  pieces_in: count,
  pieces_out: count,
})

export const reportSchema: z.ZodType<Channel[]> = z.array(z.object({
  channel: z.enum(['website', 'offline', 'instagram', 'whatsapp']),
  basis: z.enum(['staff_recorded', 'bachs_verified']),
  gross_collected: money,
  receipts: count,
}).refine(row => (row.channel === 'website') === (row.basis === 'bachs_verified')))
  .length(4).refine(rows => new Set(rows.map(row => row.channel)).size === 4)
