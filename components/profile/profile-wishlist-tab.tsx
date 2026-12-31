'use client'

import { useState } from 'react'
import { HomeProductCard } from '@/components/home/product-card'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAccountWishlist } from '@/hooks/use-account-endpoint'
import { Heart } from 'lucide-react'
import Link from '@/components/storefront/navigation-link'
import { WishlistLoading } from './profile-loading'

export function ProfileWishlistTab() {
  const [page, setPage] = useState(1)
  const {
    data: wishlistData,
    isLoading: isWishlistLoading,
    isValidating,
    error: wishlistError,
    mutate,
  } = useAccountWishlist(page)

  const results = wishlistError ? undefined : wishlistData?.data
  const pages = results ? Math.ceil(results.total / results.page_size) : 0

  async function refreshWishlist() {
    try {
      await mutate()
    } catch {
      // ApiFeedback shows read failures without repeating a wishlist change.
    }
  }

  if (isWishlistLoading && !wishlistError && !results) {
    return <WishlistLoading />
  }

  return (
    <section aria-labelledby='wishlist-heading' className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div className='flex min-w-0 flex-col gap-2'>
          <h2 id='wishlist-heading' className='account-section-title'>Saved wishlist</h2>
          <p className='max-w-md text-sm leading-6'>
            Saving a piece doesn’t reserve it or lock its price. Choose your options on the product page.
          </p>
        </div>
        {results && (
          <Button type='button' variant='outline' disabled={isValidating} onClick={refreshWishlist}>
            {isValidating ? 'Refreshing…' : 'Refresh wishlist'}
          </Button>
        )}
      </div>

      {wishlistError && (
        <ApiFeedback
          message={wishlistError.message}
          error
          onRetry={refreshWishlist}
          isRetrying={isValidating}
        />
      )}

      {results && results.items.length > 0 && (
        <div className='grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3'>
          {results.items.map((item) => (
            <HomeProductCard
              key={item.product_id}
              product={item}
              imageSizes='(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw'
            />
          ))}
        </div>
      )}
      {results?.total === 0 && page === 1 && (
        <div className='flex flex-col items-start gap-4 border border-gray-200 bg-background p-6 sm:p-8'>
          <Heart
            aria-hidden='true'
            strokeWidth={1.5}
            className='size-6 text-primary'
          />
          <div className='flex flex-col gap-1'>
            <h3 className='text-base font-semibold text-foreground'>
              Your wishlist is empty
            </h3>
            <p className='max-w-md text-sm'>
              Save pieces you love while browsing and they will appear here for
              easy access.
            </p>
          </div>
          <Button asChild>
            <Link href='/shop'>Explore the shop</Link>
          </Button>
        </div>
      )}
      {results && !results.items.length && page > 1 && (
        <p role='status' className='text-sm'>No saved pieces remain on this page.</p>
      )}
      {(pages > 1 || page > 1) && (
        <nav aria-label='Wishlist pages' className='flex flex-wrap items-center justify-between gap-3'>
          <Button type='button' variant='outline' disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          {page <= pages && <p role='status' className='text-sm'>Page {page} of {pages}</p>}
          <Button type='button' variant='outline' disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </nav>
      )}
    </section>
  )
}
