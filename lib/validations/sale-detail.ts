import { z } from 'zod'
import type { components } from '@/types/api-schema'
import { receiptSchema } from './admin-sales'
import { kobo } from '@/lib/admin/sale-draft'

type Schemas = components['schemas']
const event = z.object({
  created_at: z.iso.datetime({ offset: true }),
  actor_id: z.string().nullable(),
  actor_name: z.string().nullable(),
})

const payment = event.extend({
  id: z.uuid(),
  kind: z.enum(['sale', 'balance']),
  amount: z.string().refine(value => kobo(value) > 0),
  receipt: z.string().min(1),
}) satisfies z.ZodType<Schemas['SalePayment']>

const closure = event.extend({
  action: z.enum(['cancelled', 'returned']),
  reason: z.string(),
  restored_quantity: z.number().int().nonnegative(),
}) satisfies z.ZodType<Schemas['SaleClosure']>

const customer = z.object({
  name: z.string().nullish(),
  phone: z.string().nullish(),
  email: z.string().nullish(),
}) satisfies z.ZodType<Schemas['SaleCustomer']>

export const saleDetailSchema = z.object({
  sale: receiptSchema.extend({ customer: customer.nullish() }),
  payments: z.object({
    items: z.array(payment),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    page_size: z.number().int().positive().max(100),
  }),
  closure: closure.nullable(),
}).refine(({ sale, closure }) => {
  const collected = kobo(sale.collected)
  const total = kobo(sale.total)
  const due = kobo(sale.balance_due)

  if (closure && sale.status !== closure.action) return false
  if (sale.status === 'deposit') return due > 0 && collected + due === total
  if (sale.status === 'completed') return due === BigInt(0) && collected === total
  return due === BigInt(0) && collected <= total
})

export type SaleDetail = z.infer<typeof saleDetailSchema>
