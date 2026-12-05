'use client'

import { Search } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'
import { demoReviews } from '@/lib/admin/customer-review-demo'
import { demoPage } from '@/lib/admin/demo-pagination'
import type { ReviewFilter } from '@/types/admin-reviews'
import { AdminDemoNotice } from '../customer-review-shared'
import { ReviewFilters } from './review-filters'
import { ReviewsTable } from './reviews-table'
import { ReviewDetailSheet } from './review-detail-sheet'
import { ModerationDialog } from './moderation-dialog'

const statuses: ReviewFilter[] = ['pending', 'approved', 'rejected', 'all']

export function ReviewsPreview() {
  const { search, status, rating, page, selectedId, moderation, setSearch, setStatus, setPage } = useStoreAdminReviews()
  const query = search.trim().toLocaleLowerCase()
  const reviews = demoReviews.filter((review) => (status === 'all' || review.status === status) &&
    (rating === 'all' || String(review.rating) === rating) &&
    [review.comment, review.customer?.name, review.customer?.email, review.product?.name].some((value) => value?.toLocaleLowerCase().includes(query)))
  const selectedReview = demoReviews.find((review) => review.id === selectedId)
  const moderationReview = demoReviews.find((review) => review.id === moderation?.id)

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <AdminPageHeader title='Reviews' description='Read customer feedback and manage product-review visibility.' />
      <AdminDemoNotice />
      <Tabs value={status} onValueChange={(value) => { if (statuses.includes(value as ReviewFilter)) setStatus(value as ReviewFilter) }}>
        <TabsList className='h-auto max-w-full flex-wrap justify-start'>
          {statuses.map((value) => <TabsTrigger key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</TabsTrigger>)}
        </TabsList>
        <TabsContent value={status} className='flex min-w-0 flex-col gap-5 pt-4'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <label className='relative w-full sm:max-w-sm'>
              <span className='sr-only'>Search review text, customer or product</span>
              <Search aria-hidden='true' className='absolute top-3 left-3 size-4 text-muted-foreground' />
              <Input className='h-10 pl-10' maxLength={200} placeholder='Search reviews' value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <ReviewFilters />
          </div>
          <ReviewsTable data={demoPage(reviews, page, 6)} onPageChange={setPage} />
        </TabsContent>
      </Tabs>
      <ReviewDetailSheet review={selectedReview} />
      {moderationReview && <ModerationDialog key={`${moderationReview.id}:${moderation?.status}`} review={moderationReview} />}
    </div>
  )
}
