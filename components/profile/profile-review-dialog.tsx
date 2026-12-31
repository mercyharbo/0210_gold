'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useSWRConfig } from 'swr'

import { ReviewFields } from '@/components/catalog/review-fields'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useApiRequest } from '@/hooks/use-api-request'
import { isReviewReadKey } from '@/lib/reviews/review-reads'
import { reviewFieldErrors, reviewFormSchema, reviewStatusNote } from '@/lib/validations/review'
import { accountReview } from '@/lib/validations/review-read'
import { useToast } from '@/stores/hooks/use-toast'
import type { AccountReview, ProfileReview, ReviewFormValues } from '@/types/reviews'

export function ProfileReviewDialog({ review, onClose }: { review: ProfileReview; onClose: () => void }) {
  const { toast } = useToast()
  const { mutate } = useSWRConfig()
  const { execute, loading } = useApiRequest<AccountReview, ReviewFormValues>()

  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: { rating: review.rating, comment: review.comment },
    mode: 'onBlur',
    shouldFocusError: true,
  })

  function handleOpenChange(open: boolean) {
    if (!open && !loading) {
      onClose()
    }
  }

  async function onSubmit(values: ReviewFormValues) {
    if (values.rating === review.rating && values.comment === review.comment) {
      toast('Change your rating or comment before saving.', 'warning')
      return
    }

    try {
      const response = await execute('put', `/account/reviews/${review.product_id}`, {
        rating: values.rating,
        comment: values.comment,
      })

      const saved = accountReview.safeParse(response.data)
      if (!saved.success || saved.data.product_id !== review.product_id ||
          saved.data.rating !== values.rating || saved.data.comment !== values.comment) {
        toast('We couldn’t confirm your changes. Refresh your reviews before trying again.', 'warning')
        return
      }

      const note = reviewStatusNote(saved.data.status)
      toast(`${response.message || 'Your review has been saved.'} ${note}`.trim(), 'success')
    } catch (failure: unknown) {
      reviewFieldErrors(failure).forEach(({ name, message }, index) => {
        form.setError(name, { message }, { shouldFocus: index === 0 })
      })
      toast(failure instanceof Error ? failure.message : 'Unable to save your review.', 'failure')
      return
    }

    onClose()

    // A refresh failure never repeats or reports a failed write.
    try {
      await mutate(isReviewReadKey)
    } catch {
      toast('Your review was saved, but refreshing your reviews failed. Please refresh the page.', 'warning')
    }
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className='max-h-[90dvh] overflow-y-auto rounded-none sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Edit your review</DialogTitle>
          <DialogDescription>
            {review.product?.name && <span className='block wrap-anywhere'>{review.product.name}</span>}
            Saving changes hides your review from the product page until it’s approved again.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className='flex flex-col gap-6'>
          <fieldset disabled={loading} className='flex min-w-0 flex-col gap-6'>
            <ReviewFields form={form} idPrefix='review-edit' />
          </fieldset>

          <DialogFooter className='gap-3'>
            <Button type='button' variant='outline' disabled={loading} onClick={onClose} className='rounded-none'>
              Cancel
            </Button>
            <Button
              type='submit'
              disabled={loading || !form.formState.isDirty}
              className='rounded-none bg-secondary text-primary-foreground'
            >
              {loading ? 'Saving...' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
