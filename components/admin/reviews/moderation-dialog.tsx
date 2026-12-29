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
import { isModeratedReviewKey } from '@/lib/admin/customer-review-query'
import { moderationNoteSchema, type ModerationNoteValues } from '@/lib/validations/admin-customer-review'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'
import { useToast } from '@/stores/hooks/use-toast'
import type { AdminModeration, AdminReview, BulkModeration } from '@/types/admin-reviews'

type Props = { review: AdminReview; batch?: never } | { batch: AdminReview[]; review?: never }

export function ModerationDialog({ review, batch }: Props) {
  const { moderation, setModeration, setCheckedIds } = useStoreAdminReviews()
  const { toast } = useToast()
  const { mutate, cache } = useSWRConfig()
  const { execute, loading } = useApiRequest<AdminReview | AdminReview[], AdminModeration | BulkModeration>()
  const existingNotes = batch?.filter(item => item.moderation_note).length ?? 0
  const form = useForm<ModerationNoteValues>({
    resolver: zodResolver(moderationNoteSchema),
    mode: 'onBlur',
    shouldFocusError: true,
    // The PATCH replaces the note, so the existing note starts as the draft.
    defaultValues: { moderation_note: review?.moderation_note ?? '' },
  })
  const { errors } = form.formState
  const approving = moderation?.status === 'approved'

  function close() {
    if (!loading) setModeration(null)
  }

  async function onSubmit(values: ModerationNoteValues) {
    if (loading || !moderation) return

    try {
      const decision = {
        status: moderation.status,
        moderation_note: values.moderation_note.trim() || null,
      }
      const response = batch
        ? await execute('post', '/admin/reviews/bulk-moderate', {
            ...decision,
            review_ids: batch.map(item => item.id),
          })
        : await execute('patch', `/admin/reviews/${encodeURIComponent(review.id)}`, decision)

      toast(response.message || 'Review moderation saved.', 'success')
    } catch (failure: unknown) {
      // The dialog and note stay open after every failed save.
      const noteError = failure instanceof ApiError ? failure.fieldErrors?.moderation_note?.[0] : undefined
      if (noteError) form.setError('moderation_note', { message: noteError }, { shouldFocus: true })
      toast(failure instanceof Error ? failure.message : 'Unable to save the moderation decision.', 'failure')
      return
    }

    form.reset()
    setCheckedIds([])
    setModeration(null)

    // A refresh failure never reports the confirmed write as failed.
    try {
      await mutate(isModeratedReviewKey)
      for (const key of cache.keys()) {
        if (isModeratedReviewKey(key) && cache.get(key)?.error) {
          throw new Error('Review refresh failed')
        }
      }
    } catch {
      toast('The moderation was saved, but refreshing reviews failed. Use Refresh to update the list.', 'warning')
    }
  }

  return (
    <Dialog open={Boolean(moderation)} onOpenChange={(open) => { if (!open) close() }}>
      <DialogContent className='max-h-dvh overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>
            {approving ? 'Approve' : 'Reject'} {batch ? `${batch.length} selected ${batch.length === 1 ? 'review' : 'reviews'}` : 'review'}
          </DialogTitle>
          <DialogDescription>
            {approving ? 'Approved reviews become visible on the product page.' : 'Rejected reviews stay hidden from the product page.'} The customer is notified when the status changes.
          </DialogDescription>
        </DialogHeader>
        <form className='flex flex-col gap-5' onSubmit={form.handleSubmit(onSubmit)}>
          {batch ? (
            <ul aria-label='Selected reviews' className='flex max-h-40 flex-col gap-3 overflow-y-auto text-sm'>
              {batch.map(item => (
                <li key={item.id} className='wrap-anywhere'>
                  <p className='font-medium'>{item.customer?.name || 'Customer'} · {item.product?.name || item.product_id}</p>
                  <p>{item.rating}/5 · {item.comment}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className='text-sm wrap-anywhere'>{review.customer?.name || 'Customer'} · {review.product?.name || review.product_id}</p>
          )}
          <fieldset disabled={loading} className='flex flex-col gap-2'>
            <Label htmlFor='private-moderation-note'>{batch ? 'Shared private note (optional)' : 'Private note (optional)'} </Label>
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
          {existingNotes > 0 && (
            <label className='flex items-start gap-2 text-sm'>
              <input
                key={batch?.map(item => item.updated_at).join(',')}
                type='checkbox'
                required
                disabled={loading}
                className='size-5 shrink-0 accent-primary'
              />
              I understand that this replaces {existingNotes} existing private {existingNotes === 1 ? 'note' : 'notes'}.
              Leaving the shared note blank clears them.
            </label>
          )}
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
