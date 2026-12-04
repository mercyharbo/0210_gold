import type { AdminOrder } from '@/types/admin-orders'

export function adminOrderKey(id: string) {
  return `/api/admin/orders/${encodeURIComponent(id)}`
}

export function relatedAdminOrderRead(key: unknown) {
  return typeof key === 'string' && /^\/api\/admin\/(orders|overview)(\?|$)/.test(key)
}

export function nextOrderStep(order: AdminOrder) {
  if (order.status !== 'paid') return null
  switch (order.fulfilment_status) {
    case 'unfulfilled': return { status: 'processing', label: 'Start preparation' } as const
    case 'processing': return { status: 'shipped', label: 'Mark as dispatched' } as const
    case 'shipped': return { status: 'delivered', label: 'Mark as delivered' } as const
    default: return null
  }
}

export function checkablePayment(order: AdminOrder) {
  const attempt = order.payment_attempts.at(-1)
  return ['awaiting_payment', 'payment_review', 'expired'].includes(order.status) &&
    attempt?.checkout_id && attempt.status !== 'failed' ? attempt : null
}

export function adminOrderDate(value: string) {
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos',
  }).format(new Date(value))
}
