'use client'

import Link from '@/components/storefront/navigation-link'
import { useRef } from 'react'
import { Heart } from 'lucide-react'
import { useSWRConfig } from 'swr'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { accountWishlistKey, useAccountProfile, useAccountWishlist } from '@/hooks/use-account-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { useToast } from '@/stores/hooks/use-toast'
import type { WishlistChangeResponse } from '@/types/account'
import type { CatalogProduct } from '@/types/catalog'

export function WishlistButton({ product }: { product: CatalogProduct }) {
  const { toast } = useToast()
  const { mutate } = useSWRConfig()
  const { execute, loading } = useApiRequest<WishlistChangeResponse>()
  const submitting = useRef(false)
  const {
    data: profileResponse,
    error: profileError,
    isValidating: profileValidating,
    mutate: refreshProfile,
  } = useAccountProfile()

  const isSignedIn = Boolean(profileResponse?.data) && !profileError
  const {
    data: wishlistResponse,
    error: wishlistError,
    isLoading: wishlistLoading,
    isValidating: wishlistValidating,
    mutate: refreshWishlist,
  } = useAccountWishlist(1, isSignedIn)

  // Match the current product-card pattern: inspect the shared first 100 saved products.
  const isSaved = wishlistResponse?.data?.items.some((item) => item.product_id === product.id) ?? false
  const isGuest = profileError?.status === 401 || wishlistError?.status === 401
  const readError = profileError ?? wishlistError
  const busy = loading || wishlistLoading || wishlistValidating

  async function handleToggleWishlist() {
    if (submitting.current || busy || readError || !isSignedIn || !wishlistResponse?.data) {
      return
    }

    submitting.current = true

    try {
      const response = await execute(
        isSaved ? 'delete' : 'put',
        `/account/wishlist/${product.id}`,
      )

      toast(response.message || (isSaved ? 'Removed from wishlist.' : 'Added to wishlist.'), 'success')
    } catch (requestError: unknown) {
      toast(requestError instanceof Error ? requestError.message : 'Unable to update your wishlist.', 'failure')

      if (requestError instanceof ApiError && requestError.status === 401) {
        void refreshProfile()
      }

      submitting.current = false
      return
    }

    // Refresh errors belong to the GET; they must never repeat or report a failed write.
    try {
      await mutate((key) => typeof key === 'string' &&
        (key === accountWishlistKey || key.startsWith(`${accountWishlistKey}?`)))
    } catch {
      toast('Your wishlist was updated, but refreshing it failed. Please refresh the page.', 'warning')
    } finally {
      submitting.current = false
    }
  }

  function handleRetryWishlist() {
    void (profileError ? refreshProfile() : refreshWishlist())
  }

  if (isGuest) {
    return (
      <Button asChild variant='outline' className='size-12 rounded-none border-gray-300'>
        <Link href='/login' aria-label='Sign in to save this product'>
          <Heart className='size-5' strokeWidth={1.5} />
        </Link>
      </Button>
    )
  }

  const label = readError ? 'Wishlist unavailable' : !isSignedIn ? 'Checking your account' :
    isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`

  return (
    <>
      <Button
        type='button'
        variant='outline'
        disabled={!isSignedIn || !wishlistResponse?.data || busy || Boolean(readError)}
        aria-pressed={isSaved}
        aria-busy={busy || (!isSignedIn && !readError)}
        aria-label={label}
        onClick={handleToggleWishlist}
        className='size-12 rounded-none border-gray-300 aria-pressed:text-[#e10600]'
      >
        <Heart className='size-5' fill={isSaved ? 'currentColor' : 'none'} strokeWidth={1.5} />
      </Button>

      {readError && (
        <div className='basis-full'>
          <ApiFeedback
            message={readError.message}
            error
            onRetry={readError.status === 0 || readError.status >= 500 ? handleRetryWishlist : undefined}
            isRetrying={profileError ? profileValidating : wishlistValidating}
          />
        </div>
      )}
    </>
  )
}
