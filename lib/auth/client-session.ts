import { useVerificationUi } from '@/stores/verification-ui'
import { useCatalogSelection } from '@/stores/catalog-ui'
import { useStorefrontNavigation } from '@/stores/storefront-navigation'
import { usePricingHistoryUi } from '@/stores/pricing-history-ui'
import { useGoldPricingUi } from '@/stores/admin-gold-pricing-ui'
import { useAdminProductGuidesUi } from '@/stores/admin-product-guides-ui'
import { useAdminProductsUi } from '@/stores/admin-products-ui'
import { useAdminOrdersUi } from '@/stores/admin-orders-ui'
import { useAdminOrderDetailUi } from '@/stores/admin-order-detail-ui'
import { useCatalogBrowseUi } from '@/stores/catalog-browse-ui'
import { useAdminBannersUi } from '@/stores/admin-banners-ui'
import { useAdminCustomersUi } from '@/stores/admin-customers-ui'
import { useAdminInventoryUi } from '@/stores/admin-inventory-ui'
import { useInventoryHistoryUi } from '@/stores/inventory-history-ui'
import { useSaleHistoryUi } from '@/stores/sale-history-ui'
import { useAdminReviewsUi } from '@/stores/admin-reviews-ui'
import { useAdminUserRolesUi } from '@/stores/admin-user-roles-ui'

export function isUserScopedKey(key: unknown) {
  return typeof key === 'string' && /^\/api\/(auth|identity|admin|account|orders|checkout)(\/|\?|$)/.test(key)
}

export function resetSessionUi() {
  useVerificationUi.getState().reset()
  useCatalogSelection.getState().reset()
  useStorefrontNavigation.getState().reset()
  useAdminProductsUi.getState().reset()
  useGoldPricingUi.getState().reset()
  usePricingHistoryUi.getState().reset()
  useAdminProductGuidesUi.getState().reset()
  useAdminOrdersUi.getState().reset()
  useAdminOrderDetailUi.getState().reset()
  useCatalogBrowseUi.getState().reset()
  useAdminBannersUi.getState().reset()
  useAdminCustomersUi.getState().reset()
  useAdminInventoryUi.getState().reset()
  useSaleHistoryUi.getState().reset()
  useInventoryHistoryUi.getState().reset()
  useAdminReviewsUi.getState().reset()
  useAdminUserRolesUi.getState().reset()
}
