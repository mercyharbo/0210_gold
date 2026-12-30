import type { AccountOrder } from '@/types/account'

export function formatOrderDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' :
    new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(date)
}

export function formatOrderTimestamp(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }

  const timestamp = new Intl.DateTimeFormat('en-NG', {
    timeZone: 'Africa/Lagos',
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: false,
  }).format(date)

  return timestamp + ' WAT'
}

export function accountOrderStatus(order: Pick<AccountOrder, 'status'>) {
  switch (order.status) {
    case 'paid': return { label: 'Payment confirmed', tone: 'success' } as const
    case 'payment_review': return { label: 'Payment needs review', tone: 'warning' } as const
    case 'cancelled': return { label: 'Order cancelled', tone: 'destructive' } as const
    case 'expired': return { label: 'Payment window closed', tone: 'destructive' } as const
    default: return { label: 'Payment not confirmed', tone: 'warning' } as const
  }
}

export const fulfilmentLabels: Record<AccountOrder['fulfilment_status'], string> = {
  unfulfilled: 'Awaiting preparation', processing: 'Preparing your order',
  shipped: 'Dispatched', delivered: 'Delivered',
}
