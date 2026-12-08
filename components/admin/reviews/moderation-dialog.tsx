'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSWRConfig } from 'swr'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { isAdminReviewKey, isModeratedReviewKey, replaceAdminReview } from '@/lib/admin/customer-review-query'
import { moderationNoteSchema, type ModerationNoteValues } from '@/lib/validations/admin-customer-review'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'
import { useToast } from '@/stores/hooks/use-toast'
import type { AdminModeration, AdminReview } from '@/types/admin-reviews'

export function ModerationDialog({ review }: { review: AdminReview }) {
  const { moderation, setModeration } = useStoreAdminReviews()
  const { toast } = useToast()
  const { mutate } = useSWRConfig()
  const { execute, loading } = useApiRequest<AdminReview, AdminModeration>()
  const form = useForm<ModerationNoteValues>({
    resolver: zodResolver(moderationNoteSchema),
    mode: 'onBlur',
    shouldFocusError: true,
    // The PATCH replaces the note, so the existing note starts as the draft.
    defaultValues: { moderation_note: review.moderation_note ?? '' },
  })
  const { errors } = form.formState
  const approving = moderation?.status === 'approved'

  function close() {
    if (!loading) setModeration(null)
  }

  async function onSubmit(values: ModerationNoteValues) {
    if (loading || !moderation) return

    let saved: AdminReview | undefined

    try {
      const response = await execute('patch', `/admin/reviews/${encodeURIComponent(review.id)}`, {
        status: moderation.status,
        moderation_note: values.moderation_note.trim() || null,
      })

      saved = response.data
      toast(response.message || 'Review moderation saved.', 'success')
    } catch (failure: unknown) {
      // The dialog and note stay open after every failed save.
      const noteError = failure instanceof ApiError ? failure.fieldErrors?.moderation_note?.[0] : undefined
      if (noteError) form.setError('moderation_note', { message: noteError }, { shouldFocus: true })
      toast(failure instanceof Error ? failure.message : 'Unable to save the moderation decision.', 'failure')
      return
    }

    form.reset({ moderation_note: saved?.moderation_note ?? '' })
    setModeration(null)

    // A refresh failure never reports the confirmed write as failed.
    try {
      if (saved) await mutate(isAdminReviewKey, replaceAdminReview(saved), { revalidate: false })
      await mutate(isModeratedReviewKey)
    } catch {
      toast('The moderation was saved, but refreshing reviews failed. Use Refresh to update the list.', 'warning')
    }
  }

  return (
    <Dialog open={Boolean(moderation)} onOpenChange={(open) => { if (!open) close() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{approving ? 'Approve review' : 'Reject review'}</DialogTitle>
          <DialogDescription>
            {approving ? 'Approved reviews become visible on the product page.' : 'Rejected reviews stay hidden from the product page.'} The customer is notified when the status changes.
          </DialogDescription>
        </DialogHeader>
        <form className='flex flex-col gap-5' noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <p className='text-sm wrap-anywhere'>{review.customer?.name || 'Customer'} · {review.product?.name || review.product_id}</p>
          <fieldset disabled={loading} className='flex flex-col gap-2'>
            <Label htmlFor='private-moderation-note'>Private note (optional)</Label>
            <Textarea
              id='private-moderation-note'
              rows={4}
              {...form.register('moderation_note')}
              aria-invalid={Boolean(errors.moderation_note)}
              aria-describedby='moderation-note-help moderation-note-error'
            />
            <p id='moderation-note-help' className='text-xs text-muted-foreground'>
              Up to 2,000 characters. Never displayed to customers. Clear the note to remove it.
            </p>
            <p id='moderation-note-error' role={errors.moderation_note ? 'alert' : undefined} className='text-xs text-destructive'>
              {errors.moderation_note?.message}
            </p>
          </fieldset>
          <DialogFooter>
            <Button type='button' variant='outline' disabled={loading} onClick={close}>Cancel</Button>
            <Button type='submit' disabled={loading}>
              {loading ? 'Saving...' : approving ? 'Confirm approval' : 'Confirm rejection'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
