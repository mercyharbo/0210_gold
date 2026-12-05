'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { moderationNoteSchema } from '@/lib/validations/admin-customer-review'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'
import type { AdminReview } from '@/types/admin-reviews'

export function ModerationDialog({ review }: { review: AdminReview }) {
  const { moderation, setModeration } = useStoreAdminReviews()
  const { register, formState: { errors } } = useForm({
    resolver: zodResolver(moderationNoteSchema), mode: 'onBlur',
    defaultValues: { moderation_note: review.moderation_note || '' },
  })
  const approving = moderation?.status === 'approved'

  return (
    <Dialog open={Boolean(moderation)} onOpenChange={(open) => { if (!open) setModeration(null) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{approving ? 'Approve review' : 'Reject review'}</DialogTitle>
          <DialogDescription>{approving ? 'Approved reviews become visible on the product page.' : 'Rejected reviews stay hidden from the product page.'} The customer is notified when the status changes.</DialogDescription>
        </DialogHeader>
        <form className='flex flex-col gap-5' onSubmit={(event) => event.preventDefault()}>
          <p className='text-sm wrap-anywhere'>{review.customer?.name || 'Customer'} · {review.product?.name || review.product_id}</p>
          <div className='flex flex-col gap-2'>
            <Label htmlFor='private-moderation-note'>Private note (optional)</Label>
            <Textarea id='private-moderation-note' rows={4} {...register('moderation_note')} aria-invalid={Boolean(errors.moderation_note)} aria-describedby='moderation-note-help moderation-note-error' />
            <p id='moderation-note-help' className='text-xs text-muted-foreground'>Up to 2,000 characters. Never displayed to customers.</p>
            <p id='moderation-note-error' role={errors.moderation_note ? 'alert' : undefined} className='text-xs text-destructive'>{errors.moderation_note?.message}</p>
          </div>
          <p id='moderation-preview-explanation' role='note' className='rounded-lg bg-secondary p-3 text-sm'>UI preview — API integration pending. Saving is disabled and no moderation changes will be made.</p>
          <DialogFooter>
            <Button type='button' variant='outline' onClick={() => setModeration(null)}>Close</Button>
            <Button type='submit' disabled aria-describedby='moderation-preview-explanation'>{approving ? 'Confirm approval' : 'Confirm rejection'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
