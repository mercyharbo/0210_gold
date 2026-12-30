import { shopFields, type BrowseQuery } from './browse-query'
import type { components } from '@/types/api-schema'

export type CollectionOptions = components['schemas']['CollectionOptions']

export type BrowseCollection = {
  slug: string
  heading: string
  description: string
  options?: CollectionOptions
}

export function collectionPath(slug: string) {
  return '/categories/' + encodeURIComponent(slug)
}

export function collectionHref(slug: string, query: BrowseQuery) {
  const params = new URLSearchParams()
  if (query.q) params.set('q', query.q)
  for (const key of shopFields) {
    const value = query[key]
    if (value) params.set(key, value)
  }
  if (query.sort !== 'newest') params.set('sort', query.sort)
  if (query.page !== '1') params.set('page', query.page)
  return collectionPath(slug) + (params.size ? '?' + params : '')
}
