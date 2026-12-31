'use client'

import { useRef, type MouseEvent } from 'react'
import { useSWRConfig } from 'swr'

import { ProductCardOffer } from './product-card-offer'
import { shopCardSelection } from '@/lib/catalog/shop-card-selection'
import type { BrowseQuery } from '@/lib/catalog/browse-query'
import { Button } from '@/components/ui/button'
import {
  accountWishlistKey,
  useAccountWishlist,
} from '@/hooks/use-account-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { useToast } from '@/stores/hooks/use-toast'
import type { WishlistChangeResponse, WishlistItem } from '@/types/account'
import type { CatalogPage } from '@/types/catalog'
import { Heart } from 'lucide-react'
import Image from 'next/image'
import Link from '@/components/storefront/navigation-link'
import { catalogAnalyticsItem } from '@/lib/analytics/items'
import { trackEcommerce } from '@/lib/analytics/events'
import type { AnalyticsList } from '@/types/analytics'

export function HomeProductCard({
  product,
  imageSizes = '(max-width: 767px) 50vw, 25vw',
  analyticsList,
  shopQuery,
  visibleProductIds,
}: {
  product: CatalogPage['items'][number] | WishlistItem
  imageSizes?: string
  analyticsList?: AnalyticsList
  shopQuery?: BrowseQuery
  visibleProductIds?: string[]
}) {
  const savedItem = 'product_id' in product
  const productId = savedItem ? product.product_id : product.id
  const listed = !savedItem || product.listed
  const href = '/products/' + encodeURIComponent(product.slug)
  const selection = shopQuery && 'images' in product ? shopCardSelection(product, shopQuery) : undefined
  const images = selection?.images ?? ('images' in product ? product.images : [])
  const imageUrl = 'images' in product ? images[0]?.url : product.image_url
  const imageAlt = 'images' in product ? images[0]?.alt : product.image_alt
  const alternate = images[1]

  const { toast } = useToast()
  const { mutate } = useSWRConfig()
  const submitting = useRef(false)
  const {
    data: wishlistData,
    isLoading: isWishlistLoading,
    error: wishlistError,
  } = useAccountWishlist(1, !savedItem, visibleProductIds ?? [productId])

  // Determine if the product is already saved in the user's wishlist
  const isSaved =
    savedItem ||
    (wishlistData?.data?.items.some((item) => item.product_id === productId) ?? false)

  const { execute, loading } = useApiRequest<WishlistChangeResponse>()

  function handleSelectProduct() {
    if (analyticsList && 'images' in product) {
      trackEcommerce('select_item', [catalogAnalyticsItem(product)], analyticsList)
    }
  }

  // Handle adding/removing the product from the user's wishlist
  async function handleToggleWishlist(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault()

    if (submitting.current || loading || isWishlistLoading) {
      return
    }

    if (wishlistError) {
      toast(wishlistError.message, 'failure')
      return
    }

    submitting.current = true

    try {
      const response = await execute(
        isSaved ? 'delete' : 'put',
        `/account/wishlist/${productId}`,
      )

      toast(
        response.message ||
          (isSaved ? 'Removed from wishlist.' : 'Added to wishlist.'),
        'success',
      )
    } catch (error: unknown) {
      toast(
        error instanceof Error
          ? error.message
          : 'Unable to update your wishlist.',
        'failure',
      )
      submitting.current = false
      return
    }

    // Refresh every mounted wishlist view; a refresh failure is not a failed save.
    try {
      await mutate(
        (key) =>
          typeof key === 'string' &&
          (key === accountWishlistKey ||
            key.startsWith(`${accountWishlistKey}?`)),
      )
    } catch {
      toast(
        'Your wishlist was updated, but refreshing it failed. Please refresh the page.',
        'warning',
      )
    } finally {
      submitting.current = false
    }
  }

  return (
    <article className='flex min-w-0 flex-col gap-2'>
      <div className='relative aspect-7/10 bg-surface-subtle'>
        {listed ? (
          <Link
            href={href}
            onClick={handleSelectProduct}
            aria-label={`View ${product.name}`}
            className='group absolute inset-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-primary'
          >
            {imageUrl && (
              <Image
                src={imageUrl}
                alt={imageAlt || product.name}
                fill
                sizes={imageSizes}
                className='object-cover'
              />
            )}
            {alternate && (
              <Image
                src={alternate.url}
                alt=''
                fill
                sizes={imageSizes}
                className='object-cover opacity-0 transition-opacity duration-300 ease-[ease] group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none'
              />
            )}
          </Link>
        ) : (
          <div className='flex h-full items-center justify-center px-3 text-center text-sm text-gray-600'>
            No longer listed
          </div>
        )}
        <Button
          type='button'
          variant='ghost'
          onClick={handleToggleWishlist}
          disabled={loading || isWishlistLoading}
          aria-busy={loading || isWishlistLoading}
          aria-pressed={isSaved}
          aria-label={
            isSaved
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          className='absolute left-2 top-2 size-9 cursor-pointer rounded-full bg-background/95 p-0 text-foreground
            hover:bg-background hover:text-primary aria-pressed:text-primary disabled:opacity-75'
        >
          <Heart fill={isSaved ? 'currentColor' : 'none'} strokeWidth={1.5} />
        </Button>
      </div>
      <div className='flex min-w-0 flex-col gap-1 wrap-anywhere'>
        <h3 className='text-sm font-semibold leading-5'>
          {listed ? (
            <Link href={href} onClick={handleSelectProduct} className='hover:text-primary focus-visible:underline'>
              {product.name}
            </Link>
          ) : product.name}
        </h3>
        <ProductCardOffer product={product} selection={selection} />
      </div>
    </article>
  )
}
