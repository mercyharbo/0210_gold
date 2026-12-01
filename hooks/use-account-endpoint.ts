'use client'

import { useState } from 'react'

import { useApiRead } from './use-api-read'
import { accountProfileSchema } from '@/lib/validations/account-profile'
import type { AccountProfile, WishlistPage } from '@/types/account'

export const accountProfileKey = '/api/account/profile'
export const accountWishlistKey = '/api/account/wishlist'

const wishlistPageSize = 24

export function useAccountProfile() {
  return useApiRead<AccountProfile>(accountProfileKey, {
    schema: accountProfileSchema,
    shouldRetryOnError: false,
    revalidateOnFocus: true,
  })
}

// Matches every cached wishlist page, so mutations can revalidate all of them.
export function isAccountWishlistKey(key: unknown) {
  return typeof key === 'string' && key.startsWith(`${accountWishlistKey}?`)
}

export function useAccountWishlist(page = 1, enabled = true) {
  const key = enabled
    ? `${accountWishlistKey}?page=${page}&page_size=${wishlistPageSize}`
    : null

  return useApiRead<WishlistPage>(key, {
    shouldRetryOnError: false,
  })
}

// No membership endpoint exists, so read page by page until the product is found or pages run out.
export function useWishlistMembership(productId: string, enabled: boolean) {
  const [page, setPage] = useState(1)
  const { data, error, isLoading, isValidating, mutate } = useAccountWishlist(page, enabled)

  const wishlistResults = data?.data
  const isSaved = wishlistResults?.items.some((item) => item.product_id === productId) ?? false
  const hasMorePages = !!wishlistResults &&
    wishlistResults.page * wishlistResults.page_size < wishlistResults.total
  const shouldReadNextPage = !error && !isSaved && hasMorePages

  // Advancing during render (not in an effect) moves straight to the next page key.
  if (shouldReadNextPage) setPage(page + 1)

  return {
    isSaved,
    scanning: enabled && (isLoading || shouldReadNextPage),
    error,
    isRetrying: isValidating,
    retry: () => mutate(),
    restartScan: () => setPage(1),
  }
}
