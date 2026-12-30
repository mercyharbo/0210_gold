import 'server-only'

import { unstable_rethrow } from 'next/navigation'

import { CatalogReadError, readCatalog } from './server'
import { parseBrowseQuery, type BrowseSearchParams } from './browse-query'
import type { CatalogPage } from '@/types/catalog'
import type { components } from '@/types/api-schema'

export async function readBrowseContent(
  searchParams: Promise<BrowseSearchParams>,
  parse = parseBrowseQuery,
  collectionSlug?: string,
) {
  const params = await searchParams
  const query = parse(collectionSlug ? { ...params, category: collectionSlug } : params)
  const categoriesPath = collectionSlug ? 'categories?filters_for=' + encodeURIComponent(collectionSlug) : 'categories'

  const [productsReadResult, categoriesReadResult] = await Promise.allSettled([
    readCatalog<CatalogPage>(`products?${new URLSearchParams(query)}`),
    readCatalog<components['schemas']['PublicCategory'][]>(categoriesPath),
  ])

  return {
    query,
    serverProductResults: productsReadResult.status === 'fulfilled' ? productsReadResult.value : undefined,
    categories: categoriesReadResult.status === 'fulfilled' ? categoriesReadResult.value : [],
    productsLoadError: getCatalogReadErrorMessage(productsReadResult, 'Products are temporarily unavailable.'),
    categoriesLoadError: getCatalogReadErrorMessage(categoriesReadResult, 'Collections are temporarily unavailable. Refresh to try again.'),
  }
}

function getCatalogReadErrorMessage(result: PromiseSettledResult<unknown>, fallback: string) {
  if (result.status === 'fulfilled') {
    return undefined
  }

  const error: unknown = result.reason

  unstable_rethrow(error)

  return error instanceof CatalogReadError ? error.message : fallback
}
