import { z } from 'zod'
import type { DraftLine, RecordedSale, SaleTotals } from '@/types/admin-sales'
import { kobo } from '@/lib/admin/sale-draft'

const money = z.string().regex(/^\d{1,16}(\.\d{1,2})?$/)
const positive = money.refine(value => kobo(value) > 0)
const source = z.enum(['owned_stock', 'supplier'])
const selection = z.object({
  product_id: z.uuid(),
  variant_id: z.uuid().nullish(),
  gold_option_id: z.uuid().nullish(),
  quantity: z.number().int().positive(),
})

const quote = z.object({
  currency: z.literal('NGN'),
  items: z.array(selection.extend({ availability_mode: source, unit_price: positive })),
})

export function reviewedLines(data: unknown, lines: DraftLine[]) {
  const result = quote.safeParse(data)
  if (!result.success || result.data.items.length !== lines.length) return null

  const matches = result.data.items.every((row, index) => {
    const { item, availability_mode } = lines[index]
    return row.product_id === item.product_id && row.quantity === item.quantity
      && (row.variant_id ?? null) === (item.variant_id ?? null)
      && (row.gold_option_id ?? null) === (item.gold_option_id ?? null)
      && row.availability_mode === availability_mode
  })

  if (!matches) return null
  return lines.map((line, index) => ({ ...line, websitePrice: result.data.items[index].unit_price }))
}

export const receiptSchema = z.object({
  id: z.uuid(),
  reference: z.string().min(1),
  channel: z.enum(['offline', 'instagram', 'whatsapp']),
  status: z.enum(['deposit', 'completed', 'returned', 'cancelled']),
  created_at: z.iso.datetime({ offset: true }),
  total: positive,
  collected: positive,
  balance_due: money,
  lines: z.array(selection.extend({
    snapshot: z.object({
      name: z.string(),
      sku: z.string().nullable(),
      variant_sku: z.string().nullish(),
      unit_price: positive,
      availability_mode: source,
      karat: z.string().nullish(),
      weight_grams: z.string().nullish(),
      size: z.string().nullish(),
      color: z.string().nullish(),
    }),
    line_total: positive,
  })).min(1),
}) satisfies z.ZodType<Pick<RecordedSale, 'id' | 'reference' | 'channel' | 'status' | 'created_at' | 'total' | 'collected' | 'balance_due' | 'lines'>>

export type SaleReceipt = z.infer<typeof receiptSchema>

const aggregate = z.string().regex(/^\d+(\.\d{1,2})?$/)
const totals = z.object({
  total: aggregate,
  collected: aggregate,
  balance_due: aggregate,
  open_deposits: z.number().int().nonnegative(),
}) satisfies z.ZodType<SaleTotals>

// Keep only the permitted display name in the history cache.
export const saleHistorySchema = z.object({
  items: z.array(receiptSchema.extend({
    customer: z.object({ name: z.string().nullish() }).nullish(),
  })),
  summary: totals,
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive().max(100),
})

export type HistoryPage = z.infer<typeof saleHistorySchema>
export type HistorySale = HistoryPage['items'][number]
