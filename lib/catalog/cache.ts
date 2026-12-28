import type { CatalogKind } from '@/types/catalog'

export function affectedCatalogKey(key: unknown, kind: CatalogKind | 'gold-rates') {
  if (typeof key !== 'string') return false
  if (/^\/api\/admin\/inventory\/(stock|sale-products)\?/.test(key)) {
    return kind === 'products' || kind === 'categories'
  }
  const resources = kind === 'categories' ? ['categories', 'products']
    : kind === 'gold-rates' ? ['gold-rates', 'products'] : [kind]
  return resources.some((resource) => key.startsWith(`/api/catalog/${resource}`) || key.startsWith(`/api/admin/${resource}`))
}

export function pricingKey(key: unknown) {
  return affectedCatalogKey(key, 'gold-rates') || key === '/api/catalog/gold-purities'
    || (typeof key === 'string' && key.startsWith('/api/admin/gold-'))
}
