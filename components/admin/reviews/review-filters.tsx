import { AdminFilterSheet } from '@/components/admin/admin-filter-sheet'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useStoreAdminReviews } from '@/stores/hooks/use-admin-reviews'

const statuses = ['pending', 'approved', 'rejected', 'all'] as const

export function ReviewFilters() {
  const { search, setSearch, rating, setRating, status, setStatus, resetFilters } = useStoreAdminReviews()

  function chooseStatus(value: string) {
    const match = statuses.find(option => option === value)
    if (match) {
      setStatus(match)
    }
  }

  return (
    <AdminFilterSheet
      title='Filter reviews'
      search={search}
      searchLabel='Search review text, customer or product'
      searchMaxLength={200}
      placeholder='Search reviews'
      onSearch={setSearch}
      activeCount={Number(status !== 'pending') + Number(rating !== 'all')}
      onReset={resetFilters}
    >
      <div className='flex flex-col gap-2'>
        <Label htmlFor='review-status'>Review status</Label>
        <Select value={status} onValueChange={chooseStatus}>
          <SelectTrigger id='review-status' size='md' className='h-10 w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All statuses</SelectItem>
            <SelectItem value='pending'>Pending</SelectItem>
            <SelectItem value='approved'>Approved</SelectItem>
            <SelectItem value='rejected'>Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className='flex flex-col gap-2'>
        <Label htmlFor='review-rating'>Rating</Label>
        <Select value={rating} onValueChange={setRating}>
          <SelectTrigger id='review-rating' size='md' className='h-10 w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All ratings</SelectItem>
            {[5, 4, 3, 2, 1].map(stars => (
              <SelectItem key={stars} value={String(stars)}>
                {stars} {stars === 1 ? 'star' : 'stars'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </AdminFilterSheet>
  )
}
