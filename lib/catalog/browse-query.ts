import { isSupportedSize, productColorOptions } from '@/lib/products/product-options'

export const shopFields = ['min_price', 'max_price', 'gold_karat', 'size', 'color', 'in_stock'] as const
export type BrowseQuery = {
  q: string
  category: string
  sort: string
  page: string
} & Partial<Record<typeof shopFields[number], string>>
export type BrowsePath = '/shop' | '/new-arrivals'
export type BrowseSearchParams = Record<string, string | string[] | undefined>

export const catalogSortOptions = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name: A to Z' },
  { value: 'name_desc', label: 'Name: Z to A' },
]

export const shopPricePattern = /^\d{1,14}$/

export function parseShopQuery(params: BrowseSearchParams): BrowseQuery {
  const query = parseBrowseQuery(params)

  for (const key of shopFields) {
    const raw = params[key]
    if (typeof raw !== 'string' || !raw) continue

    const value = raw.trim()
    if (key === 'size' && isSupportedSize(value)) query.size = value
    if (key === 'color' && productColorOptions.some((color) => color === value)) query.color = value
    if (key === 'gold_karat' && /^(?:[1-9]|1\d|2[0-4])k$/.test(value)) query.gold_karat = value
    if (key === 'in_stock' && value === 'true') query.in_stock = value
    if ((key === 'min_price' || key === 'max_price') && shopPricePattern.test(value)) {
      query[key] = String(Number(value))
    }
  }

  if (Number(query.min_price) > Number(query.max_price)) {
    delete query.min_price
    delete query.max_price
  }
  return query
}

export function parseBrowseQuery(params: BrowseSearchParams): BrowseQuery {
  const value = (key: string) => typeof params[key] === 'string' ? params[key] : ''

  return {
    q: value('q').slice(0, 100),
    category: value('category').slice(0, 180),
    sort: catalogSortOptions.some((option) => option.value === value('sort')) ? value('sort') : 'newest',
    page: /^[1-9]\d*$/.test(value('page')) && Number.isSafeInteger(Number(value('page'))) ? value('page') : '1',
  }
}

export function browseHref(path: BrowsePath, query: BrowseQuery) {
  if (path === '/new-arrivals' && !activeBrowseFilters(query) && query.sort === 'newest' && query.page === '1') {
    return path
  }
  if (path === '/shop' && !activeBrowseFilters(query) && query.sort === 'newest') {
    return query.page === '1' ? path : path + '?page=' + query.page
  }
  return `${path}?${new URLSearchParams(query)}`
}

export function clearBrowseFilters(query: BrowseQuery, collectionSlug = ''): BrowseQuery {
  return { q: '', category: collectionSlug, sort: query.sort, page: '1' }
}

export function activeBrowseFilters(query: Partial<BrowseQuery>, collectionSlug?: string) {
  const category = collectionSlug ? undefined : query.category
  return [query.q, category, ...shopFields.map((key) => query[key])].filter(Boolean).length
}
