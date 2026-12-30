import { z } from 'zod'
import type { components } from '@/types/api-schema'
import type { AdminAccess } from '@/types/admin-user-roles'
import { canOpenAdminPage } from './page-access'

export type StaffNotification = components['schemas']['NotificationData']
export type InboxPage = components['schemas']['Page_NotificationData_']
export type ReadResult = components['schemas']['ChangedData']

export const inboxSchema: z.ZodType<InboxPage> = z.object({
  items: z.array(z.object({
    id: z.uuid(),
    kind: z.string(),
    resource_id: z.string(),
    message: z.string().trim().min(1),
    is_read: z.boolean(),
    created_at: z.iso.datetime({ offset: true }),
  })),
  page: z.number().int().positive(),
  page_size: z.number().int().min(1).max(100),
  total: z.number().int().nonnegative(),
})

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
