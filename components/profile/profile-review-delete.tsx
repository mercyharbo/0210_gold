'use client'

import { useState } from 'react'
import { useSWRConfig } from 'swr'

import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { Button } from '@/components/ui/button'
import { useApiRequest } from '@/hooks/use-api-request'
import { isReviewReadKey } from '@/lib/reviews/review-reads'
import { useToast } from '@/stores/hooks/use-toast'

export function ProfileReviewDelete({ productId }: { productId: string }) {
  const [open, setOpen] = useState(false)
  const { toast } = useToast()
  const { mutate } = useSWRConfig()
  const { execute, loading } = useApiRequest<{ deleted: boolean }>()

  async function handleDelete() {
    try {
      const response = await execute('delete', `/account/reviews/${productId}`)
      if (response.data?.deleted !== true) {
        toast('We couldn’t confirm removal. Refresh your reviews before trying again.', 'warning')
        return
      }

      toast(response.message || 'Review removed.', 'success')
    } catch (failure: unknown) {
      // Keep the dialog open so the customer can retry or cancel.
      toast(failure instanceof Error ? failure.message : 'Unable to remove this review.', 'failure')
      return
    }

    setOpen(false)

    try {
      await mutate(isReviewReadKey)
    } catch {
      toast('Your review was removed, but refreshing your reviews failed. Please refresh the page.', 'warning')
    }
  }

  return (
    <>
      <Button type='button' variant='outline' onClick={() => setOpen(true)} className='rounded-none'>
        Delete review
      </Button>

      <ConfirmDialog
        isOpen={open}
        onOpenChange={setOpen}
        title='Delete this review?'
        description='It will be removed from your account and from the product page.'
        confirmText='Delete review'
        variant='destructive'
        isPending={loading}
        onConfirm={() => void handleDelete()}
      />
    </>
  )
}
