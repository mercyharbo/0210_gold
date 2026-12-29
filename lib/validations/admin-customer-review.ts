import { z } from 'zod'
import type { AdminCustomer, AdminCustomerPage, CustomerMetrics } from '@/types/admin-customers'
import type { AdminReview, AdminReviewPage } from '@/types/admin-reviews'

const date = z.iso.datetime({ offset: true })
const money = z.string().regex(/^\d+\.\d{2}$/)
const pagination = {
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().min(1).max(100),
}

export const customerMetricsSchema: z.ZodType<CustomerMetrics> = z.object({
  total_customers: z.number().int().nonnegative(),
  new_customers: z.number().int().nonnegative(),
  paying_customers: z.number().int().nonnegative(),
  repeat_buyers: z.number().int().nonnegative(),
}).refine(row => row.repeat_buyers <= row.paying_customers &&
  row.paying_customers <= row.total_customers && row.new_customers <= row.total_customers)

export const adminCustomerSchema: z.ZodType<AdminCustomer> = z.object({
  profile: z.object({
    id: z.string().min(1), email: z.string(), name: z.string(),
    first_name: z.string().nullable(), last_name: z.string().nullable(), phone: z.string().nullable(),
    role: z.literal('customer'), created_at: date, updated_at: date,
  }),
  order_count: z.number().int().nonnegative(),
  paid_order_count: z.number().int().nonnegative(),
  paid_total: money,
  purchase_count: z.number().int().nonnegative(),
  purchase_total: money,
}).refine(row => row.purchase_count <= row.paid_order_count && row.paid_order_count <= row.order_count)

export const adminCustomerPageSchema: z.ZodType<AdminCustomerPage> = z.object({
  ...pagination, items: z.array(adminCustomerSchema),
})

export const adminReviewSchema: z.ZodType<AdminReview> = z.object({
  id: z.string().min(1), product_id: z.string().min(1), customer_id: z.string().min(1),
  rating: z.number().int().min(1).max(5), comment: z.string().min(1).max(2000),
  status: z.enum(['pending', 'approved', 'rejected']), verified_purchase: z.literal(true),
  created_at: date, updated_at: date, moderation_note: z.string().nullable(), moderated_by: z.string().nullable(),
  customer: z.object({ id: z.string(), name: z.string(), email: z.string() }).nullable().optional(),
  product: z.object({ id: z.string(), name: z.string(), slug: z.string(),
    image_url: z.url().nullable(), image_alt: z.string().nullable(),
  }).nullable().optional(),
})

export const adminReviewPageSchema: z.ZodType<AdminReviewPage> = z.object({
  ...pagination, items: z.array(adminReviewSchema),
})

export const moderationNoteSchema = z.object({
  moderation_note: z.string().trim().max(2000, 'Use 2,000 characters or fewer.'),
})

export type ModerationNoteValues = z.infer<typeof moderationNoteSchema>
