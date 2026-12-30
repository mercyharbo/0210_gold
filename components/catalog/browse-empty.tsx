import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { activeBrowseFilters, clearBrowseFilters, type BrowseQuery } from '@/lib/catalog/browse-query'

export function BrowseEmpty({ query, collectionSlug, onClear }: {
  query: BrowseQuery
  collectionSlug?: string
  onClear: (query: BrowseQuery) => void
}) {
  const filtered = activeBrowseFilters(query, collectionSlug) > 0

  return (
    <div className='flex flex-col items-start gap-4 py-12'>
      <h2 className='text-xl font-medium'>
        {filtered ? 'No pieces match your filters' : 'No pieces to show yet'}
      </h2>
      {filtered ? (
        <Button
          variant='link'
          className='h-auto p-0 text-foreground'
          onClick={() => onClear(clearBrowseFilters(query, collectionSlug))}
        >
          Clear filters
        </Button>
      ) : collectionSlug ? (
        <Link href='/shop' className='text-sm underline underline-offset-4 hover:text-primary'>
          Explore the shop
        </Link>
      ) : (
        <p className='text-sm'>Visit again as our collection grows.</p>
      )}
    </div>
  )
}
