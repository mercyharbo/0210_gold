'use client'

import { inboxSchema, type InboxPage } from '@/lib/admin/notifications'
import { refundSchema, type Refund } from '@/lib/validations/admin-refund'
import { procurementSchema, type Procurement } from '@/lib/validations/procurement'
import { movementKey, reportKey, type MovementFilters, type Period } from '@/lib/admin/inventory-history'
import { movementSchema, reportSchema } from '@/lib/validations/inventory-history'
import type { ZodType } from 'zod'
import { useApiRead } from './use-api-read'
import { saleHistoryKey } from '@/lib/admin/sale-history'
import { saleDetailSchema, type SaleDetail } from '@/lib/validations/sale-detail'
import { saleDetailKey } from '@/lib/admin/sale-detail'
import { saleHistorySchema, type HistoryPage } from '@/lib/validations/admin-sales'
import { inventoryKey, saleProductsKey } from '@/lib/admin/inventory'
import { saleProductsSchema, type SaleProducts } from '@/lib/validations/sale-products'
import type { SaleFilters, SaleSearch } from '@/types/admin-sales'
import { inventorySchema } from '@/lib/validations/admin-inventory'
import type { InventoryFilters, InventoryPage } from '@/types/admin-inventory'
import { adminSettingsSchema } from '@/lib/validations/admin-settings'
import type { AdminSettings } from '@/types/admin-settings'
import { accountProfileSchema } from '@/lib/validations/account-profile'
import type { CatalogBanner, CatalogCategory, CatalogGuide, CatalogGuidePage, CatalogPage, AdminProductDetail, CatalogRate, CatalogPurity } from '@/types/catalog'
import type { IdentityProfile } from '@/types/identity'
import type { AdminOverview, OverviewPeriod } from '@/types/admin-overview'
import { adminOverviewSchema } from '@/lib/validations/admin-overview'
import { adminOrderSchema, adminOrderPageSchema } from '@/lib/validations/admin-orders'
import type { AdminOrder, AdminOrderPage } from '@/types/admin-orders'
import { adminOrderKey } from '@/lib/commerce/admin-order-detail'
import type { RateHistoryPage } from '@/types/pricing-history'
import { historySchema } from '@/lib/validations/pricing-history'
import { pricingHistoryKey, type HistoryFilters } from '@/lib/pricing/history'
import { marketSchema } from '@/lib/validations/gold-market'
import type { MarketReview } from '@/types/gold-market'
import { goldRatesSchema, adminPuritiesSchema } from '@/lib/validations/gold-rates'
import { bannerListSchema, bannerSchema } from '@/lib/validations/admin-banner'
import { adminCustomerKey, adminReviewsKey } from '@/lib/admin/customer-review-query'
import { adminCustomerPageSchema, adminCustomerSchema, adminReviewPageSchema, customerMetricsSchema } from '@/lib/validations/admin-customer-review'
import type { AdminCustomer, AdminCustomerPage, CustomerMetrics } from '@/types/admin-customers'
import type { AdminReviewPage } from '@/types/admin-reviews'
import { adminAccessKey, adminUsersKey } from '@/lib/admin/user-roles-query'
import { adminAccessSchema, adminUserPageSchema } from '@/lib/validations/admin-user-roles'
import type { AdminAccess, AdminUserPage } from '@/types/admin-user-roles'

export const adminSettingsKey = '/api/admin/settings'

function readOptions<T>(schema: ZodType<T>) {
  return { schema, shouldRetryOnError: false }
}

export function useAdminSaleDetail(id: string | null, page: number) {
  const key = id ? saleDetailKey(id, page) : null
  return useApiRead<SaleDetail>(key, { ...readOptions(saleDetailSchema), refreshWhenHidden: false })
}

export function useAdminSaleHistory(filters: SaleFilters | null, page: number) {
  const key = filters ? saleHistoryKey(filters, page) : null
  return useApiRead<HistoryPage>(key, { ...readOptions(saleHistorySchema), refreshWhenHidden: false })
}

export function useAdminInventory(filters: InventoryFilters, page: number) {
  return useApiRead<InventoryPage>(inventoryKey(filters, page), { ...readOptions(inventorySchema), refreshWhenHidden: false })
}

export function useAdminMovements(filters: MovementFilters | null, page: number) {
  return useApiRead(filters ? movementKey(filters, page) : null, readOptions(movementSchema))
}

export function useAdminCollections(period: Period | null) {
  return useApiRead(period ? reportKey(period) : null, readOptions(reportSchema))
}

export function useAdminSaleProducts(params: SaleSearch | null) {
  return useApiRead<SaleProducts>(params ? saleProductsKey(params) : null, readOptions(saleProductsSchema))
}

export function useAdminSettings() {
  return useApiRead<AdminSettings>(adminSettingsKey, readOptions(adminSettingsSchema))
}

export const adminCheckKey = '/api/admin/auth-check'

export function useAdminPricingHistory(filters: HistoryFilters, page: number, enabled: boolean) {
  return useApiRead<RateHistoryPage>(enabled ? pricingHistoryKey(filters, page) : null, readOptions(historySchema))
}

export function useAdminGoldMarket(enabled: boolean, onSuccess: () => void) {
  const key = enabled ? '/api/admin/gold-market' : null
  return useApiRead<MarketReview>(key, { ...readOptions(marketSchema), onSuccess })
}

export function useAdminGoldPurities(enabled: boolean) {
  return useApiRead<CatalogPurity[]>(enabled ? '/api/admin/gold-purities' : null, readOptions(adminPuritiesSchema))
}

export function useAdminGoldRates(enabled = true) {
  return useApiRead<CatalogRate[]>(enabled ? '/api/admin/gold-rates' : null, { schema: goldRatesSchema, shouldRetryOnError: false })
}

export function useAdminOrder(id: string | null) {
  return useApiRead<AdminOrder>(id ? adminOrderKey(id) : null, readOptions(adminOrderSchema))
}

export function useAdminOrders(query: string | null, { keepPreviousData = true } = {}) {
  const key = query === null ? null : `/api/admin/orders?${query}`
  return useApiRead<AdminOrderPage>(key, { ...readOptions(adminOrderPageSchema), keepPreviousData })
}

export function useAdminOverview(period: OverviewPeriod) {
  const key = `/api/admin/overview?period=${period}`
  return useApiRead<AdminOverview>(key, { ...readOptions(adminOverviewSchema), keepPreviousData: true })
}

export function useAdminRefund(id: string | null) {
  const key = id ? `/api/admin/refunds/${encodeURIComponent(id)}` : null
  return useApiRead<Refund>(key, readOptions(refundSchema))
}

export function useAdminProcurement(id: string | null) {
  const key = id ? `/api/admin/procurement/${encodeURIComponent(id)}` : null
  return useApiRead<Procurement>(key, readOptions(procurementSchema))
}

export function useAdminCheck(enabled: boolean) {
  return useApiRead<IdentityProfile>(enabled ? adminCheckKey : null, readOptions(accountProfileSchema))
}

export function useAdminCategories() {
  return useApiRead<CatalogCategory[]>('/api/admin/categories', { shouldRetryOnError: false })
}

export function useAdminBanners() {
  return useApiRead<CatalogBanner[]>('/api/admin/banners', { schema: bannerListSchema, shouldRetryOnError: false })
}

export function useAdminBanner(id: string | null) {
  const key = id ? `/api/admin/banners/${encodeURIComponent(id)}` : null
  return useApiRead<CatalogBanner>(key, readOptions(bannerSchema))
}

export function useAdminCategory(id: string | null) {
  return useApiRead<CatalogCategory>(id ? `/api/admin/categories/${encodeURIComponent(id)}` : null, { shouldRetryOnError: false })
}

export function useAdminProductGuides(query: string | null) {
  const key = query === null ? null : `/api/admin/product-guides?${query}`
  return useApiRead<CatalogGuidePage>(key, { shouldRetryOnError: false })
}

export function useAdminProductGuide(id: string | null) {
  const key = id ? `/api/admin/product-guides/${encodeURIComponent(id)}` : null
  return useApiRead<CatalogGuide>(key, { shouldRetryOnError: false })
}

export function useAdminProducts(query: string | null) {
  const key = query === null ? null : `/api/admin/products?${query}`
  return useApiRead<CatalogPage>(key, { shouldRetryOnError: false, keepPreviousData: true })
}

export function adminProductKey(id: string) {
  return `/api/admin/products/${encodeURIComponent(id)}`
}

export function useAdminProduct(id: string | null) {
  return useApiRead<AdminProductDetail>(id ? adminProductKey(id) : null, { shouldRetryOnError: false })
}

export function useAdminCustomerMetrics() {
  return useApiRead<CustomerMetrics>('/api/admin/customer-metrics', readOptions(customerMetricsSchema))
}

export function useAdminCustomers(query: string | null) {
  return useApiRead<AdminCustomerPage>(query === null ? null : `/api/admin/customers?${query}`, readOptions(adminCustomerPageSchema))
}

export function useAdminCustomer(id: string | null) {
  return useApiRead<AdminCustomer>(id ? adminCustomerKey(id) : null, readOptions(adminCustomerSchema))
}

export function useAdminReviews(query: string | null) {
  return useApiRead<AdminReviewPage>(query === null ? null : adminReviewsKey(query), readOptions(adminReviewPageSchema))
}

export function useAdminAccess() {
  return useApiRead<AdminAccess>(adminAccessKey, { schema: adminAccessSchema, shouldRetryOnError: false })
}

export function useAdminUsers(query: string | null) {
  const key = query === null ? null : adminUsersKey(query)
  return useApiRead<AdminUserPage>(key, { ...readOptions(adminUserPageSchema), keepPreviousData: false })
}

export function useAdminNotifications(page: number, unreadOnly: boolean, size = 24) {
  const params = new URLSearchParams({ page: String(page), page_size: String(size) })
  if (unreadOnly) params.set('unread_only', 'true')
  return useApiRead<InboxPage>(`/api/admin/notifications?${params}`, { ...readOptions(inboxSchema), refreshWhenHidden: false })
}
