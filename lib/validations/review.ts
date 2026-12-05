import { z } from 'zod'
import { ApiError } from '@/lib/api/client'
import type { AccountReview } from '@/types/reviews'

export const reviewFormSchema = z.object({
  rating: z.number().int().min(1, 'Choose a rating.').max(5, 'Choose up to five stars.'),
  comment: z.string().trim().min(1, 'Write your review.').max(2000, 'Use no more than 2,000 characters.'),
})

export const reviewFieldNames = ['rating', 'comment'] as const

// Map server field errors onto the review form's inline fields.
export function reviewFieldErrors(failure: unknown) {
  if (!(failure instanceof ApiError) || !failure.fieldErrors) return []

  return reviewFieldNames.flatMap((name) => {
    const message = failure.fieldErrors?.[name]?.[0]
    return message ? [{ name, message }] : []
  })
}

// Moderation keeps identical resubmissions in their current state, so read the returned status.
export function reviewStatusNote(status: AccountReview['status']) {
  if (status === 'approved') return 'It is published on the product page.'
  if (status === 'rejected') return 'It is not published on the product page.'
  return 'It will appear on the product page after approval.'
}
