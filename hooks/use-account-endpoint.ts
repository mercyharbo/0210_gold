'use client'

import { useApiRead } from './use-api-read'
import type { AccountAddress } from '@/lib/validations/account-address'
import { accountProfileSchema } from '@/lib/validations/account-profile'
import type { AccountProfile, WishlistResponse } from '@/types/account'

export const accountProfileKey = '/api/account/profile'
export const accountWishlistKey = '/api/account/wishlist'
export const accountAddressesKey = '/api/account/addresses'

export function useAccountProfile() {
  return useApiRead<AccountProfile>(accountProfileKey, {
    schema: accountProfileSchema,
    shouldRetryOnError: false,
    revalidateOnFocus: true,
  })
}

export function useAccountWishlist(page = 1, enabled = true) {
  return useApiRead<WishlistResponse>(
    enabled ? `${accountWishlistKey}?page=${page}&page_size=100` : null,
    {
      shouldRetryOnError: false,
      revalidateOnFocus: true,
    },
  )
}

export function useAccountAddresses() {
  return useApiRead<AccountAddress[]>(accountAddressesKey, {
    shouldRetryOnError: false,
    revalidateOnFocus: true,
  })
}

export function useAccountPreferences() {
  return useApiRead('/api/account/category-preferences', {
    shouldRetryOnError: false,
    revalidateOnFocus: true,
  })
}