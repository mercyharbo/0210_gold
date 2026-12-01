'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Heart } from 'lucide-react'
import { useSWRConfig } from 'swr'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import {
  accountProfileKey,
  isAccountWishlistKey,
  useAccountProfile,
  useWishlistMembership,
} from '@/hooks/use-account-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { useToast } from '@/stores/hooks/use-toast'
import type { WishlistChange } from '@/types/account'
import type { CatalogProduct } from '@/types/catalog'

const buttonClassName = 'size-12 rounded-none border-gray-300'

// Network failures and server/dependency errors may clear up; 403 and 404 will not.
function isRetryable(status: number) {
  return status === 0 || status >= 500
}

export function WishlistButton({ product }: { product: CatalogProduct }) {
  const { toast } = useToast()
  const { mutate, cache } = useSWRConfig()
  const { execute, loading } = useApiRequest<WishlistChange>()
  const {
    data: profile,
    error: profileError,
    isValidating: profileValidating,
    mutate: mutateProfile,
  } = useAccountProfile()

  const isGuest = profileError?.status === 401
  const isSignedIn = !!profile?.data && !isGuest
  const accountError = profileError && !isGuest ? profileError : undefined
  const { isSaved, scanning, error, isRetrying, retry, restartScan } =
    useWishlistMembership(product.id, isSignedIn)
  const wishlistError = error && error.status !== 401 ? error : undefined
  const readError = accountError ?? wishlistError

  // Server-confirmed state, kept until the refreshed wishlist agrees with it.
  const [confirmedSaved, setConfirmedSaved] = useState<boolean | null>(null)

  const saved = confirmedSaved ?? isSaved

  if (confirmedSaved !== null && !scanning && !error && confirmedSaved === isSaved) {
    setConfirmedSaved(null)
  }

  async function refreshWishlist(warning: string) {
    await mutate(isAccountWishlistKey, undefined, { revalidate: true })

    const refreshFailed = [...cache.keys()].some((key) =>
      isAccountWishlistKey(key) && cache.get(key)?.error)

    restartScan()
    if (refreshFailed) toast(warning, 'warning')
  }

  function handleRequestError(requestError: unknown, fallback: string) {
    if (requestError instanceof ApiError && requestError.status === 401) {
      toast('Please sign in to save products to your wishlist.', 'info')
      void mutate(accountProfileKey)
      return
    }

    toast(requestError instanceof Error ? requestError.message : fallback, 'failure')
  }

  async function handleSaveProduct() {
    if (loading) return

    try {
      const response = await execute('put', `/account/wishlist/${product.id}`)

      setConfirmedSaved(true)
      toast(response.message ?? 'Product saved.', 'success')
    } catch (requestError: unknown) {
      handleRequestError(requestError, 'This product could not be saved. Try again.')
      return
    }

    await refreshWishlist('Product saved, but your wishlist could not refresh. Reload to see the latest.')
  }

  async function handleRemoveProduct() {
    if (loading) return

    try {
      const response = await execute('delete', `/account/wishlist/${product.id}`)

      setConfirmedSaved(false)
      toast(response.message ?? 'Product removed.', 'success')
    } catch (requestError: unknown) {
      handleRequestError(requestError, 'This product could not be removed. Try again.')
      return
    }

    await refreshWishlist('Product removed, but your wishlist could not refresh. Reload to see the latest.')
  }

  if (isGuest) {
    return (
      <Button asChild variant='outline' className={buttonClassName}>
        <Link href='/login' aria-label='Sign in to save this product'>
          <Heart className='size-5' strokeWidth={1.5} />
        </Link>
      </Button>
    )
  }

  const busy = loading || scanning
  const label = accountError
    ? 'Wishlist unavailable'
    : !isSignedIn
      ? 'Checking your account'
      : saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`

  function retryRead() {
    void (accountError ? mutateProfile() : retry())
  }

  return (
    <>
      <Button
        type='button'
        variant='outline'
        disabled={!isSignedIn || busy}
        aria-pressed={saved}
        aria-busy={busy}
        aria-label={label}
        title={label}
        onClick={saved ? handleRemoveProduct : handleSaveProduct}
        className={buttonClassName}
      >
        <Heart className={saved ? 'size-5 fill-current' : 'size-5'} strokeWidth={1.5} />
      </Button>

      {readError && (
        <div className='basis-full'>
          <ApiFeedback
            message={readError.message}
            error
            onRetry={isRetryable(readError.status) ? retryRead : undefined}
            isRetrying={accountError ? profileValidating : isRetrying}
          />
        </div>
      )}
    </>
  )
}
