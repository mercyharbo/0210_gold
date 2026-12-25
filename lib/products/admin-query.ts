import { validateProductRangeFilters } from '@/lib/validations/admin-product-filters'
import type { ProductListFilters } from '@/stores/admin-products-ui'

export const ADMIN_PRODUCTS_PAGE_SIZE = 24

export function adminProductsQuery(
  filters: ProductListFilters,
  search = filters.search,
) {
  const ranges = validateProductRangeFilters(filters)
  if (ranges.hasErrors) return null
  const query = new URLSearchParams({
    page: String(Math.max(1, filters.page)),
    page_size: String(ADMIN_PRODUCTS_PAGE_SIZE),
    sort: filters.sort || 'newest',
  })

  const entries: Array<[string, string]> = [
    ['q', search.trim()],
    ['category', filters.category],
    ['status', filters.status],
    ['label', filters.label],
    ['min_price', ranges.price.min],
    ['max_price', ranges.price.max],
    ['in_stock', filters.availability],
    ['stock_min', ranges.stock.min],
    ['stock_max', ranges.stock.max],
  ]

  for (const [name, value] of entries) {
    if (value !== '') query.set(name, value)
  }

  return query.toString()
}
