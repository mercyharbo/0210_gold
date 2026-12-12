'use client'

import { useId, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useSWRConfig } from 'swr'

import { Button } from '@/components/ui/button'
import { useReviewEligibility } from '@/hooks/use-account-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { isReviewReadKey } from '@/lib/reviews/review-reads'
import { reviewFieldErrors, reviewFormSchema, reviewStatusNote } from '@/lib/validations/review'
import { useToast } from '@/stores/hooks/use-toast'
import type { AccountReview, ReviewFormValues } from '@/types/reviews'
import { ReviewFields } from './review-fields'

const emptyReview: ReviewFormValues = { rating: 0, comment: '' }

export function ProductReviewForm({ productId, accountId }: { productId: string; accountId: string }) {
  const id = useId()
  const { toast } = useToast()
  const { mutate } = useSWRConfig()
  const [open, setOpen] = useState(false)
  const eligibility = useReviewEligibility(productId)
  const { execute, loading } = useApiRequest<AccountReview, ReviewFormValues>()

  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: emptyReview,
    mode: 'onBlur',
    shouldFocusError: true,
  })

  const access = eligibility.data?.data
  const existing = access?.review
  const allowed = !eligibility.error &&
    !eligibility.isLoading &&
    access?.eligible &&
    access.account_id === accountId &&
    access.product_id === productId

  function startReview() {
    if (existing) {
      form.reset({ rating: existing.rating, comment: existing.comment })
    }
    setOpen(true)
  }

  async function onSubmit(values: ReviewFormValues) {
    if (!allowed || !open || loading) {
      return
    }

    let savedReview: AccountReview | undefined

    try {
      const response = await execute('put', `/account/reviews/${productId}`, {
        rating: values.rating,
        comment: values.comment,
      })

      savedReview = response.data
      toast(`${response.message || 'Your review has been saved.'} ${savedReview ? reviewStatusNote(savedReview.status) : ''}`.trim(), 'success')
    } catch (failure: unknown) {
      // Drafts survive every failure, including PURCHASE_REQUIRED.
      reviewFieldErrors(failure).forEach(({ name, message }, index) => {
        form.setError(name, { message }, { shouldFocus: index === 0 })
      })
      toast(failure instanceof Error ? failure.message : 'Unable to save your review.', 'failure')
      return
    }

    form.reset(emptyReview)
    setOpen(false)

    // A refresh failure never repeats or reports a failed write.
    try {
      await mutate(isReviewReadKey)
    } catch {
      toast('Your review was saved, but refreshing reviews failed. Please refresh the page.', 'warning')
    }
  }

  if (!allowed || (!open && eligibility.isValidating)) {
    return null
  }

  const title = existing ? 'Edit your review' : 'Write a review'

  return (
    <div className='flex min-w-0 flex-col items-start gap-4'>
      <Button
        type='button'
        variant='outline'
        className='h-11 rounded-none'
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={loading}
        onClick={open ? () => {
          form.reset(emptyReview)
          setOpen(false)
        } : startReview}
      >
        {open ? 'Cancel' : title}
      </Button>
      {open && (
        <form
          id={id}
          aria-label={title}
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className='flex w-full max-w-xl flex-col gap-5'
        >
          <fieldset disabled={loading} className='flex min-w-0 flex-col gap-5'>
            <ReviewFields form={form} idPrefix={id} />
          </fieldset>
          <Button type='submit' disabled={loading} className='h-11 self-start rounded-none'>
            {loading ? 'Saving...' : existing ? 'Save changes' : 'Submit review'}
          </Button>
        </form>
      )}
    </div>
  )
}
