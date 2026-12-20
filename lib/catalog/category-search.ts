import type { CatalogCategory } from '@/types/catalog'

// Older API responses and generated contracts can omit the category code.
export function categorySkuCode(category: CatalogCategory) {
  const value = 'sku_code' in category ? category.sku_code : null
  return typeof value === 'string' && /^[A-Z]{2,4}$/.test(value) ? value : null
}

export function filterCategories(categories: CatalogCategory[], search: string) {
  const query = search.trim().toLowerCase()
  if (!query) return categories

  return categories.filter((category) =>
    category.name.toLowerCase().includes(query) ||
    category.slug.toLowerCase().includes(query) ||
    categorySkuCode(category)?.toLowerCase().includes(query),
  )
}
