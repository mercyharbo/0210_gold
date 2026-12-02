'use client'

import { HomeProductCard } from '@/components/home/product-card'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAccountWishlist } from '@/hooks/use-account-endpoint'
import { Heart } from 'lucide-react'
import Link from '@/components/storefront/navigation-link'
import { WishlistLoading } from './profile-loading'

export function ProfileWishlistTab() {
  const {
    data: wishlistData,
    isLoading: isWishlistLoading,
    isValidating,
    error: wishlistError,
    mutate,
  } = useAccountWishlist()

  const savedItems = wishlistData?.data?.items ?? []

  if (isWishlistLoading && !wishlistData?.data) {
    return <WishlistLoading />
  }

  return (
    <section aria-labelledby='wishlist-heading' className='flex flex-col gap-6'>
      <div className='flex flex-col gap-2'>
        <h2 id='wishlist-heading' className='account-section-title'>
          Saved wishlist
        </h2>
        <p className='text-sm text-gray-600'>
          Pieces you have saved for later.
        </p>
      </div>

      {wishlistError && (
        <ApiFeedback
          message={wishlistError.message}
          error
          onRetry={() => {
            void mutate()
          }}
          isRetrying={isValidating}
        />
      )}

      {savedItems.length > 0 ? (
        <div className='grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3'>
          {savedItems.map((item) => (
            <HomeProductCard
              key={item.product_id}
              product={item}
              imageSizes='(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw'
            />
          ))}
        </div>
      ) : (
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
            <p className='max-w-md text-sm text-gray-600'>
              Save pieces you love while browsing and they will appear here for
              easy access.
            </p>
          </div>
          <Button asChild>
            <Link href='/shop'>Explore the shop</Link>
          </Button>
        </div>
      )}
    </section>
  )
}
