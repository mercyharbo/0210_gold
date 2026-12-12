'use client'

import { useApiRead } from './use-api-read'
import { accountProfileSchema } from '@/lib/validations/account-profile'
import { accountAddressesSchema } from '@/lib/validations/account-address'
import { accountPreferencesSchema } from '@/lib/validations/account-preferences'
import type { AccountAddress } from '@/lib/validations/account-address'
import type { AccountProfile, PreferencesBody, WishlistResponse } from '@/types/account'
import type { AccountOrderPage } from '@/types/account'
import { accountOrderPageSchema } from '@/lib/validations/account-order'
import { accountReviewsKey, reviewEligibilityKey } from '@/lib/reviews/review-reads'
import type { AccountReviewPage, ReviewEligibility } from '@/types/reviews'
import { accountReviewPageSchema, reviewEligibilitySchema } from '@/lib/validations/review-read'

export const accountProfileKey = '/api/account/profile'
export const accountWishlistKey = '/api/account/wishlist'
export const accountAddressesKey = '/api/account/addresses'
export const accountPreferencesKey = '/api/account/category-preferences'

export function useAccountOrders(page = 1) {
  return useApiRead<AccountOrderPage>(`/api/orders?page=${page}&page_size=24`, {
    schema: accountOrderPageSchema,
    shouldRetryOnError: false,
  })
}

export function useAccountAddresses(enabled = true) {
  return useApiRead<AccountAddress[]>(enabled ? accountAddressesKey : null, {
    schema: accountAddressesSchema,
    shouldRetryOnError: false,
  })
}

export function useAccountProfile() {
  return useApiRead<AccountProfile>(accountProfileKey, {
    schema: accountProfileSchema,
    shouldRetryOnError: false,
  })
}

export function useAccountWishlist(page = 1, enabled = true) {
  return useApiRead<WishlistResponse>(
    enabled ? `${accountWishlistKey}?page=${page}&page_size=100` : null,
    {
      shouldRetryOnError: false,
    },
  )
}

export function useAccountPreferences() {
  return useApiRead<PreferencesBody>(accountPreferencesKey, {
    schema: accountPreferencesSchema,
    shouldRetryOnError: false,
  })
}

export function useReviewEligibility(productId: string | null) {
  return useApiRead<ReviewEligibility>(productId ? reviewEligibilityKey(productId) : null, {
    schema: reviewEligibilitySchema,
    keepPreviousData: false,
    revalidateOnMount: true,
    revalidateOnFocus: true,
    shouldRetryOnError: false,
  })
}

export function useAccountReviews(page = 1) {
  return useApiRead<AccountReviewPage>(`${accountReviewsKey}?page=${page}&page_size=24`, {
    schema: accountReviewPageSchema,
    shouldRetryOnError: false,
  })
}
