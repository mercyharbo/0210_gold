'use client'

import { useApiRead } from './use-api-read'
import type { CatalogCategory, CatalogPage, CatalogPrice, CatalogPurity, CatalogSettings } from '@/types/catalog'
import { productReviewsKey } from '@/lib/reviews/review-reads'
import type { PublicProductReviews } from '@/types/reviews'
import { publicProductReviewsSchema } from '@/lib/validations/review-read'
import { storeSettingsSchema } from '@/lib/validations/admin-settings'

export const catalogGoldPuritiesKey = '/api/catalog/gold-purities'

export function useCatalogGoldPurities(enabled = true) {
  return useApiRead<CatalogPurity[]>(enabled ? catalogGoldPuritiesKey : null, { shouldRetryOnError: false })
}

export function useCatalogProducts(queryString: string, serverProductResults?: CatalogPage) {
  return useApiRead<CatalogPage>(`/api/catalog/products?${queryString}`, { initialData: serverProductResults, shouldRetryOnError: false })
}

export function useCatalogSearch(search: string, enabled: boolean) {
  const query = new URLSearchParams({ q: search, sort: 'newest', page: '1', page_size: '4' })

  return useApiRead<CatalogPage>(enabled ? `/api/catalog/products?${query}` : null, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })
}

export function useCatalogCategories() {
  return useApiRead<CatalogCategory[]>('/api/catalog/categories', { shouldRetryOnError: false })
}

export const catalogSettingsKey = '/api/catalog/settings'

export function useCatalogSettings() {
  return useApiRead<CatalogSettings>(catalogSettingsKey, { schema: storeSettingsSchema, shouldRetryOnError: false })
}

export function useCatalogPrice(slug: string, karat: string | null, goldOptionId?: string | null, weight?: number | null, enabled = true) {
  const params = new URLSearchParams()
  if (karat) params.set('karat', karat)
  if (goldOptionId) params.set('gold_option_id', goldOptionId)
  if (weight !== undefined && weight !== null) params.set('weight_grams', String(weight))
  const query = params.size ? `?${params}` : ''
  return useApiRead<CatalogPrice>(enabled ? `/api/catalog/products/${encodeURIComponent(slug)}/price${query}` : null, { shouldRetryOnError: false })
}

export function useProductReviews(slug: string, page: number) {
  return useApiRead<PublicProductReviews>(productReviewsKey(slug, page), {
    schema: publicProductReviewsSchema,
    shouldRetryOnError: false,
  })
}
