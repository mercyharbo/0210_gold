'use client'

import { Check, Eye, MoreHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useReviewPermissions } from '@/hooks/use-review-permissions'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'

export function ReviewActions({ reviewId, productName }: { reviewId: string; productName?: string }) {
  const { approve, reject } = useReviewPermissions()
  const { setSelectedId, setModeration } = useStoreAdminReviews()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' size='icon' aria-label={`Actions for review of ${productName || 'unavailable product'}`}>
          <MoreHorizontal aria-hidden='true' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuItem onSelect={() => setSelectedId(reviewId)}><Eye aria-hidden='true' /> View review</DropdownMenuItem>
        {approve && (
          <DropdownMenuItem onSelect={() => setModeration({ id: reviewId, status: 'approved' })}>
            <Check aria-hidden='true' /> Approve
          </DropdownMenuItem>
        )}
        {reject && (
          <DropdownMenuItem onSelect={() => setModeration({ id: reviewId, status: 'rejected' })}>
            <X aria-hidden='true' /> Reject
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
