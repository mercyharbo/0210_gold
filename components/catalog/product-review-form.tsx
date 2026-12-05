'use client'

import { useId } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useSWRConfig } from 'swr'

import Link from '@/components/storefront/navigation-link'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAccountProfile } from '@/hooks/use-account-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { isReviewReadKey } from '@/lib/reviews/review-reads'
import { reviewFieldErrors, reviewFormSchema, reviewStatusNote } from '@/lib/validations/review'
import { useToast } from '@/stores/hooks/use-toast'
import type { AccountReview, ReviewFormValues } from '@/types/reviews'
import { ReviewFields } from './review-fields'

const emptyReview: ReviewFormValues = { rating: 0, comment: '' }

export function ProductReviewForm({ productId }: { productId: string }) {
  const id = useId()
  const { toast } = useToast()
  const { mutate } = useSWRConfig()
  const account = useAccountProfile()
  const { execute, loading } = useApiRequest<AccountReview, ReviewFormValues>()

  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: emptyReview,
    mode: 'onBlur',
    shouldFocusError: true,
  })

  const accountStatus = account.error?.status
  const isSignedIn = Boolean(account.data?.data) && accountStatus !== 401 && accountStatus !== 403

  async function onSubmit(values: ReviewFormValues) {
    if (loading || account.error || !account.data?.data) return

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

    // A refresh failure never repeats or reports a failed write.
    try {
      await mutate(isReviewReadKey)
    } catch {
      toast('Your review was saved, but refreshing reviews failed. Please refresh the page.', 'warning')
    }
  }

  return (
    <section aria-labelledby={`${id}-heading`} className='flex min-w-0 flex-col gap-5 border border-gray-200 p-5 sm:p-6'>
      <div className='flex flex-col gap-2'>
        <h3 id={`${id}-heading`} className='text-lg font-semibold'>Write a review</h3>
        <p className='text-sm leading-6'>
          Only signed-in, verified customers who bought this product through their account can submit a review. New and edited reviews require approval before publication.
        </p>
      </div>

      {account.isLoading && !account.data && !account.error && (
        <p role='status' className='text-sm'>Checking your account...</p>
      )}

      {accountStatus === 401 && (
        <div className='flex flex-col items-start gap-3'>
          <p className='text-sm'>Sign in to the account you used to buy this piece to write a review.</p>
          <Button asChild variant='outline' className='rounded-none'>
            <Link href='/login'>Sign in</Link>
          </Button>
        </div>
      )}

      {accountStatus === 403 && <p className='text-sm'>{account.error?.message}</p>}

      {account.error && accountStatus !== 401 && accountStatus !== 403 && (
        <ApiFeedback
          error
          message={account.error.message}
          onRetry={() => void account.mutate().catch(() => undefined)}
          isRetrying={account.isValidating}
        />
      )}

      {isSignedIn && (
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className='flex min-w-0 flex-col gap-5'
        >
          <fieldset disabled={loading} className='flex min-w-0 flex-col gap-5'>
            <ReviewFields form={form} idPrefix={id} />
          </fieldset>

          <Button type='submit' disabled={loading || Boolean(account.error)} className='self-start rounded-none'>
            {loading ? 'Submitting...' : 'Submit review'}
          </Button>
        </form>
      )}
    </section>
  )
}
