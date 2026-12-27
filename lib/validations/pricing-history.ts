import { z } from 'zod'
import { GOLD_KARAT_PATTERN } from './product-gold-options'

const stamp = z.iso.datetime({ offset: true })
const amount = z.string().regex(/^-?\d+(?:\.\d{1,2})?$/)
const rate = amount.refine((value) => Number(value) > 0).nullable()
const count = z.number().int().nonnegative()
const method = z.enum(['manual', 'supplier_markup', 'market_markup', 'custom', 'market', 'imported', 'removed', 'unknown'])

const event = z.object({
  id: z.uuid(),
  karat: z.string().regex(GOLD_KARAT_PATTERN),
  basis: z.enum(['supplier', 'selling']),
  action: z.enum(['set', 'removed']),
  method,
  rate,
  previous_rate: rate,
  change: amount.nullable(),
  change_percent: amount.nullable(),
  source_label: z.string().nullable(),
  recorded_at: stamp,
  observed_at: stamp.nullish(),
  expires_at: stamp.nullable(),
  actor_id: z.string().nullish(),
  actor_name: z.string().nullable(),
  supplier_cost: rate,
  market_reference: rate,
  markup_percent: amount.nullable(),
  gross_spread: amount.nullable(),
}).refine((row) => (row.action === 'removed') === (row.rate === null))

export const historySchema = z.object({
  summary: z.object({ supplier: count.nullable(), selling: count, approvals: count }),
  actors: z.array(z.object({ id: z.string(), name: z.string().nullable() })),
  items: z.array(event).max(100),
  total: count,
  page: count.min(1),
  page_size: count.min(1).max(100),
})
