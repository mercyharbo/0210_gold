import type { BrowseQuery } from './browse-query'

export function collectionPath(slug: string) {
  return '/categories/' + encodeURIComponent(slug)
}

export function collectionHref(slug: string, query: BrowseQuery) {
  const params = new URLSearchParams()
  if (query.q) params.set('q', query.q)
  if (query.sort !== 'newest') params.set('sort', query.sort)
  if (query.page !== '1') params.set('page', query.page)
  return collectionPath(slug) + (params.size ? '?' + params : '')
}
