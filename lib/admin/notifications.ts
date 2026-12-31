import { z } from 'zod'
import type { components } from '@/types/api-schema'
import type { AdminAccess } from '@/types/admin-user-roles'
import { canOpenAdminPage } from './page-access'

export type StaffNotification = components['schemas']['NotificationData']
export type InboxPage = components['schemas']['Page_NotificationData_']
export type ReadResult = components['schemas']['ChangedData']

export { inboxSchema } from '@/lib/validations/notifications'

export function isInboxKey(key: unknown) {
  return typeof key === 'string' && key.startsWith('/api/admin/notifications?')
}

export function destination(item: StaffNotification, access?: AdminAccess) {
  const id = item.resource_id
  const order = '/admin/orders/' + id
  const valid = z.uuid().safeParse(id).success
  const allowed = (path: string) => canOpenAdminPage(access, path)

  switch (item.kind) {
    case 'refund':
      if (valid && allowed(order + '/refund')) return { href: order + '/refund', label: 'View refund' }
      break
    case 'order':
    case 'payment_exception':
      if (valid && allowed(order)) return { href: order, label: 'View order' }
      break
    case 'review':
      if (allowed('/admin/reviews')) return { href: '/admin/reviews', label: 'View reviews' }
      break
    case 'low_stock':
      if (allowed('/admin/inventory')) return { href: '/admin/inventory', label: 'View inventory' }
  }
  return null
}
