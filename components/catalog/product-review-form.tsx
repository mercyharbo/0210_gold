'use client'

import { useId } from 'react'
import { Star } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import type { ReviewFormValues } from '@/types/reviews'

export const productReviewSchema = z.object({
  rating: z.number().int().min(1, 'Choose a rating.').max(5, 'Choose up to five stars.'),
  comment: z.string().trim().min(1, 'Write your review.').max(2000, 'Use no more than 2,000 characters.'),
})

export function ProductReviewForm({ productId }: { productId: string }) {
  const id = useId()
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(productReviewSchema),
    defaultValues: { rating: 0, comment: '' },
    mode: 'onBlur',
    shouldFocusError: true,
  })
  const rating = useWatch({ control: form.control, name: 'rating' })
  const comment = useWatch({ control: form.control, name: 'comment' })

  return (
    <section aria-labelledby={`${id}-heading`} className='flex min-w-0 flex-col gap-5 border border-gray-200 p-5 sm:p-6'>
      <div className='flex flex-col gap-2'>
        <h3 id={`${id}-heading`} className='text-lg font-semibold'>Write a review</h3>
        <p className='text-sm leading-6'>Only signed-in, verified customers who bought this product through their account can submit a review. New and edited reviews require approval before publication.</p>
      </div>
      <form
        data-product-id={productId}
        onSubmit={(event) => event.preventDefault()}
        aria-describedby={`${id}-unavailable`}
        noValidate
        className='flex min-w-0 flex-col gap-5'
      >
        <fieldset className='flex flex-col gap-3' aria-describedby={form.formState.errors.rating ? `${id}-rating-error` : undefined}>
          <legend className='pb-3 text-sm font-medium'>Your rating</legend>
          <div className='flex flex-wrap gap-2'>
            {[1, 2, 3, 4, 5].map((value) => (
              <label
                key={value}
                className='relative flex size-11 cursor-pointer items-center justify-center border border-gray-300 hover:bg-gray-50 has-focus-visible:ring-2 has-focus-visible:ring-primary has-checked:border-foreground'
              >
                <input
                  type='radio'
                  value={value}
                  aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                  className='sr-only'
                  {...form.register('rating', { valueAsNumber: true })}
                />
                <Star aria-hidden='true' className='size-5' fill={value <= rating ? 'currentColor' : 'none'} />
              </label>
            ))}
          </div>
          <FieldError id={`${id}-rating-error`} errors={[form.formState.errors.rating]} />
        </fieldset>
        <Field className='gap-2' data-invalid={Boolean(form.formState.errors.comment)}>
          <FieldLabel htmlFor={`${id}-comment`}>Your review</FieldLabel>
          <Textarea
            id={`${id}-comment`}
            rows={5}
            maxLength={2000}
            aria-invalid={Boolean(form.formState.errors.comment)}
            aria-describedby={`${id}-count${form.formState.errors.comment ? ` ${id}-comment-error` : ''}`}
            className='rounded-none border-gray-300'
            {...form.register('comment')}
          />
          <p id={`${id}-count`} className='text-xs'>{comment.length} / 2,000 characters</p>
          <FieldError id={`${id}-comment-error`} errors={[form.formState.errors.comment]} />
        </Field>
        <p id={`${id}-unavailable`} className='text-sm'>Review submission is not connected yet. Nothing entered here will be sent.</p>
        <Button type='submit' disabled className='self-start rounded-none'>Submit review</Button>
      </form>
    </section>
  )
}
