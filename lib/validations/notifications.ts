import { z } from 'zod'
import type { components } from '@/types/api-schema'

export type CustomerInbox = components['schemas']['CustomerInbox']
export type NotificationItem = components['schemas']['NotificationData']
export type NotificationChange = components['schemas']['ChangedData']

export const inboxSchema = z.object({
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

export const customerInboxSchema: z.ZodType<CustomerInbox> = inboxSchema.extend({
  account_id: z.string().min(1),
  unread_count: z.number().int().nonnegative(),
})

export function notificationOrderId(item: NotificationItem) {
  if (!['order', 'payment', 'fulfilment', 'refund'].includes(item.kind)) {
    return null
  }

  return z.uuid().safeParse(item.resource_id).success ? item.resource_id : null
}
