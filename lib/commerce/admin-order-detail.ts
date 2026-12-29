import { affectedCatalogKey } from '@/lib/catalog/cache'
import { workflowSummary } from './order-workflow'
import type { AdminAccess } from '@/types/admin-user-roles'
import type { AdminOrder } from '@/types/admin-orders'

export function adminOrderKey(id: string) {
  return `/api/admin/orders/${encodeURIComponent(id)}`
}

export function relatedAdminOrderRead(key: unknown) {
  return typeof key === 'string' && /^\/api\/admin\/(orders|overview)(\?|$)/.test(key)
}

export function customerOrderRelatedRead(key: unknown) {
  return relatedAdminOrderRead(key) ||
    (typeof key === 'string' && /^\/api\/admin\/(customers|customer-metrics)([/?]|$)/.test(key))
}

export function paymentRelatedRead(key: unknown) {
  return customerOrderRelatedRead(key) || affectedCatalogKey(key, 'products') ||
    (typeof key === 'string' && /^\/api\/admin\/inventory\/(movements|channels)([/?]|$)/.test(key))
}

export function orderPermissions(access?: AdminAccess) {
  const owner = access?.role === 'super_admin'
  const view = access && access.role !== 'customer' && access.permissions.includes('orders.view')
  return {
    delivery: owner || Boolean(view && access.permissions.includes('orders.manage_delivery')),
    payment: owner || Boolean(view && access.permissions.includes('orders.reconcile_payments')),
  }
}

export function canDecide(order: AdminOrder) {
  return order.status === 'paid' && order.acceptance_status === 'pending' &&
    !order.acceptance && order.fulfilment_status === 'unfulfilled'
}

export function nextOrderStep(order: AdminOrder) {
  if (!workflowSummary(order).canFulfil) return null
  if (order.fulfilment_status === 'processing' && order.procurement_status && order.procurement_status !== 'packaged') {
    return null
  }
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
