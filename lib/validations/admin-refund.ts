import { z } from 'zod'
import { refundLabels } from '@/lib/commerce/order-workflow'
import type { components } from '@/types/api-schema'
import type { AdminOrder } from '@/types/admin-orders'

export type Refund = components['schemas']['RefundData']
export type RefundBody = components['schemas']['RefundLookup'] | components['schemas']['RefundRequest']

const providerId = z.string().max(200).regex(/^rfnd_[A-Za-z0-9_-]+$/, 'Enter a Bachs refund ID beginning with rfnd_.')

export const recoverySchema = z.object({ provider_id: z.string().trim().pipe(providerId) })

export const refundSchema = z.object({
  order_id: z.uuid(),
  amount: z.string().regex(/^\d{1,16}(?:\.\d{1,2})?$/).refine(value => /[1-9]/.test(value)),
  currency: z.literal('NGN'),
  status: z.enum(Object.keys(refundLabels) as Refund['status'][]),
  attempt_id: z.uuid().nullish(),
  provider_id: providerId.nullish(),
  updated_at: z.iso.datetime({ offset: true }),
}) satisfies z.ZodType<Refund>

function canonicalAmount(value: string) {
  const [whole, decimal = ''] = value.split('.')
  return whole + '.' + decimal.padEnd(2, '0')
}

export function matchesOrder(order: AdminOrder, refund: Refund) {
  return order.id === refund.order_id && order.acceptance_status === 'declined' &&
    order.status === 'paid' && order.fulfilment_status === 'unfulfilled' &&
    order.currency === refund.currency && canonicalAmount(order.total) === canonicalAmount(refund.amount)
}

export function refundAction(order: AdminOrder, refund: Refund) {
  if (!matchesOrder(order, refund) || order.refund_status !== refund.status) return null
  switch (refund.status) {
    case 'requested': return !refund.attempt_id && !refund.provider_id ? 'submit' : null
    case 'failed': return refund.attempt_id ? 'retry' : null
    case 'processing':
    case 'submitting':
    case 'review':
      if (!refund.attempt_id) return null
      return refund.provider_id ? 'verify' : 'recover'
    default: return null
  }
}
