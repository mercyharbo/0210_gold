'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Star } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import type { ProfileReview, ReviewFormValues } from '@/types/reviews'

const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Choose a rating.').max(5),
  comment: z.string().trim().min(1, 'Write your review.').max(2000, 'Use no more than 2,000 characters.'),
})

export function ProfileReviewDialog({ review, onClose }: { review: ProfileReview; onClose: () => void }) {
  const { register, control, formState: { errors } } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: review.rating, comment: review.comment },
    mode: 'onBlur',
  })
  const selectedRating = useWatch({ control, name: 'rating' })
  const comment = useWatch({ control, name: 'comment' })

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
    >
      <DialogContent className='max-h-[90dvh] overflow-y-auto rounded-none sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Edit your review</DialogTitle>
          <DialogDescription>
            Update your rating and comment. Edited reviews require approval before publication.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => event.preventDefault()} noValidate className='flex flex-col gap-6'>
          <fieldset
            className='flex flex-col gap-3'
            data-invalid={Boolean(errors.rating)}
            aria-describedby={errors.rating ? 'review-rating-error' : undefined}
          >
            <legend className='pb-3 text-sm font-medium'>Your rating</legend>
            <div className='flex gap-1 sm:gap-2'>
              {[1, 2, 3, 4, 5].map((rating) => (
                <label
                  key={rating}
                  className='relative flex size-11 cursor-pointer items-center justify-center border border-gray-300
                    hover:bg-gray-50 has-focus-visible:ring-2 has-focus-visible:ring-primary has-checked:border-foreground'
                >
                  <input
                    type='radio'
                    value={rating}
                    aria-label={`${rating} ${rating === 1 ? 'star' : 'stars'}`}
                    className='sr-only'
                    {...register('rating', { valueAsNumber: true })}
                  />
                  <Star aria-hidden='true' className='size-5' fill={rating <= selectedRating ? 'currentColor' : 'none'} />
                </label>
              ))}
            </div>
            <FieldError id='review-rating-error' errors={[errors.rating]} />
          </fieldset>

          <Field className='gap-2' data-invalid={Boolean(errors.comment)}>
            <FieldLabel htmlFor='review-comment'>Your review</FieldLabel>
            <Textarea
              id='review-comment'
              rows={5}
              maxLength={2000}
              aria-invalid={Boolean(errors.comment)}
              aria-describedby={`review-comment-count${errors.comment ? ' review-comment-error' : ''}`}
              className='rounded-none border-gray-300 bg-gray-50'
              {...register('comment')}
            />
            <p id='review-comment-count' className='text-xs text-gray-600'>{comment.length} / 2,000 characters</p>
            <FieldError id='review-comment-error' errors={[errors.comment]} />
          </Field>

          <p id='review-save-unavailable' className='text-sm text-gray-600'>Saving review changes is currently unavailable.</p>

          <DialogFooter className='gap-3'>
            <Button type='button' variant='outline' onClick={onClose} className='rounded-none'>Cancel</Button>
            <Button type='submit' disabled aria-describedby='review-save-unavailable' className='rounded-none bg-secondary text-primary-foreground'>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
