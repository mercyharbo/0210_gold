import { z } from 'zod'
import type { AccountReviewPage, PublicProductReviews } from '@/types/reviews'

const review = z.object({
  id: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(1).max(2000),
  verified_purchase: z.literal(true),
  created_at: z.iso.datetime({ offset: true }),
})

const pagination = {
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().min(1).max(100),
}

export const publicProductReviewsSchema: z.ZodType<PublicProductReviews> = z.object({
  ...pagination,
  items: z.array(review.extend({ author_name: z.string() })),
  average_rating: z.string().regex(/^(?:[1-4]\.\d{2}|5\.00)$/).nullable(),
  rating_count: z.number().int().nonnegative(),
})

export const accountReviewPageSchema: z.ZodType<AccountReviewPage> = z.object({
  ...pagination,
  items: z.array(review.extend({
    product_id: z.string().min(1),
    status: z.enum(['pending', 'approved', 'rejected']),
    updated_at: z.iso.datetime({ offset: true }),
  })),
})
