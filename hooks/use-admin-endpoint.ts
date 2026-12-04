'use client'

import { useApiRead } from './use-api-read'
import { accountProfileSchema } from '@/lib/validations/account-profile'
import type { CatalogBanner, CatalogCategory, CatalogPage, CatalogProduct } from '@/types/catalog'
import type { IdentityProfile } from '@/types/identity'
import type { AdminOverview, OverviewPeriod } from '@/types/admin-overview'
import { adminOverviewSchema } from '@/lib/validations/admin-overview'
import { adminOrderSchema, adminOrderPageSchema } from '@/lib/validations/admin-orders'
import type { AdminOrder, AdminOrderPage } from '@/types/admin-orders'
import { adminOrderKey } from '@/lib/commerce/admin-order-detail'

export const adminCheckKey = '/api/admin/auth-check'

export function useAdminOrder(id: string | null) {
  return useApiRead<AdminOrder>(id ? adminOrderKey(id) : null, {
    schema: adminOrderSchema,
    shouldRetryOnError: false,
  })
}

export function useAdminOrders(query: string | null) {
  return useApiRead<AdminOrderPage>(query === null ? null : `/api/admin/orders?${query}`, {
    schema: adminOrderPageSchema,
    keepPreviousData: true,
    shouldRetryOnError: false,
  })
}

export function useAdminOverview(period: OverviewPeriod) {
  return useApiRead<AdminOverview>(`/api/admin/overview?period=${period}`, {
    schema: adminOverviewSchema,
    keepPreviousData: true,
    shouldRetryOnError: false,
  })
}

export function useAdminCheck(enabled: boolean) {
  return useApiRead<IdentityProfile>(enabled ? adminCheckKey : null, {
    schema: accountProfileSchema,
    shouldRetryOnError: false,
  })
}

export function useAdminCategories() {
  return useApiRead<CatalogCategory[]>('/api/admin/categories', { shouldRetryOnError: false })
}

export function useAdminBanners() {
  return useApiRead<CatalogBanner[]>('/api/admin/banners', { shouldRetryOnError: false })
}

export function useAdminCategory(id: string | null) {
  return useApiRead<CatalogCategory>(id ? `/api/admin/categories/${encodeURIComponent(id)}` : null, { shouldRetryOnError: false })
}

export function useAdminProducts(query: string) {
  return useApiRead<CatalogPage>(`/api/admin/products?${query}`, {
    shouldRetryOnError: false, keepPreviousData: true,
  })
}

export function useAdminProduct(id: string | null) {
  return useApiRead<CatalogProduct>(id ? `/api/admin/products/${encodeURIComponent(id)}` : null, {
    shouldRetryOnError: false,
  })
}
