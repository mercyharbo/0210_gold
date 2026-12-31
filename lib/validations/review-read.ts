import { z } from 'zod'
import type { AccountReviewPage, PublicProductReviews, ReviewEligibility } from '@/types/reviews'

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

export const accountReview = review.extend({
  product_id: z.uuid(),
  status: z.enum(['pending', 'approved', 'rejected']),
  updated_at: z.iso.datetime({ offset: true }),
})

export const accountReviewPageSchema: z.ZodType<AccountReviewPage> = z.object({
  ...pagination,
  items: z.array(accountReview.extend({
    product: z.object({
      name: z.string().trim().min(1),
      slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    }).nullable(),
  })),
})

export const reviewEligibilitySchema: z.ZodType<ReviewEligibility> = z.object({
  account_id: z.string().min(1),
  product_id: z.uuid(),
  eligible: z.boolean(),
  review: accountReview.nullable(),
}).refine(({ eligible, review, product_id }) => !review || (eligible && review.product_id === product_id))
