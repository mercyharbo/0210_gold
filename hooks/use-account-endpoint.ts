'use client'

import { customerInboxSchema, type CustomerInbox } from '@/lib/validations/notifications'
import { useApiRead } from './use-api-read'
import { wishlistSchema } from '@/lib/validations/account-wishlist'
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

export function useAccountAddresses(enabled = true, { revalidateOnMount = true } = {}) {
  return useApiRead<AccountAddress[]>(enabled ? accountAddressesKey : null, {
    schema: accountAddressesSchema,
    revalidateOnMount,
    keepPreviousData: false,
    shouldRetryOnError: false,
  })
}

export function useAccountProfile() {
  return useApiRead<AccountProfile>(accountProfileKey, {
    schema: accountProfileSchema,
    shouldRetryOnError: false,
  })
}

export function useAccountWishlist(page = 1, enabled = true, productIds?: string[]) {
  const options = { schema: wishlistSchema, shouldRetryOnError: false, keepPreviousData: false }
  const result = useApiRead<WishlistResponse>(
    enabled ? `${accountWishlistKey}?page=${page}&page_size=100` : null,
    options,
  )

  // A miss on the shared first page is inconclusive when older saves exist.
  const saved = result.data?.data
  const query = new URLSearchParams({ page_size: '100' })
  const lookup = enabled && productIds?.length && saved && !result.error && saved.total > saved.items.length
  if (lookup) {
    for (const id of productIds) {
      query.append('product_id', id)
    }
  }
  const membership = useApiRead<WishlistResponse>(lookup ? accountWishlistKey + '?' + query : null, options)

  return lookup ? membership : result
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
    keepPreviousData: false,
    revalidateOnMount: true,
    revalidateOnFocus: true,
    shouldRetryOnError: false,
  })
}

const notificationsPath = '/api/account/notifications?'

export function isAccountInboxKey(key: unknown) {
  return typeof key === 'string' && key.startsWith(notificationsPath)
}

export function useAccountNotifications(page: number, unreadOnly: boolean) {
  const params = new URLSearchParams({ page: String(page), page_size: '24' })
  if (unreadOnly) {
    params.set('unread_only', 'true')
  }

  const key = notificationsPath + params
  const inbox = useApiRead<CustomerInbox>(key, {
    schema: customerInboxSchema,
    keepPreviousData: false,
    revalidateOnMount: true,
    refreshWhenHidden: false,
    shouldRetryOnError: false,
  })

  return { inbox, key }
}
