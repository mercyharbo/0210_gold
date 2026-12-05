'use client'

import { SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter, SheetTrigger } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'

export function ReviewFilters() {
  const { rating, filtersOpen, setRating, setFiltersOpen } = useStoreAdminReviews()

  return (
    <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
      <SheetTrigger asChild><Button variant='outline' className='h-10'><SlidersHorizontal aria-hidden='true' /> Filters{rating !== 'all' ? ' (1)' : ''}</Button></SheetTrigger>
      <SheetContent className='flex flex-col gap-6'>
        <SheetHeader><SheetTitle>Filter reviews</SheetTitle><SheetDescription>Choose an exact rating. This preview filters demo records only.</SheetDescription></SheetHeader>
        <div className='flex flex-col gap-3 px-4'>
          <Label htmlFor='review-rating-filter'>Rating</Label>
          <Select value={rating} onValueChange={setRating}>
            <SelectTrigger id='review-rating-filter' size='md' className='w-full'><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value='all'>All ratings</SelectItem>
              {[5, 4, 3, 2, 1].map((value) => <SelectItem key={value} value={String(value)}>{value} {value === 1 ? 'star' : 'stars'}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <SheetFooter>
          <Button onClick={() => setFiltersOpen(false)}>Show results</Button>
          <Button variant='outline' onClick={() => setRating('all')}>Clear rating</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
