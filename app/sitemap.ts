import type { MetadataRoute } from 'next'
import { collectionPath } from '@/lib/catalog/collection'
import { readCatalog } from '@/lib/catalog/server'
import type { CatalogPage } from '@/types/catalog'

import { getCanonicalSiteUrl, isSiteIndexable } from '@/lib/site-url'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getCanonicalSiteUrl()

  if (!isSiteIndexable() || !siteUrl) {
    return []
  }

  const routes: MetadataRoute.Sitemap = [
    '/', '/shop', '/new-arrivals', '/categories', '/about', '/contact', '/faq',
    '/terms-and-conditions', '/return-policy', '/privacy-policy', '/shipping-information',
  ].map((path) => ({ url: siteUrl + path }))
  const collections = new Set<string>()
  let page = 1
  let result: CatalogPage
  do {
    result = await readCatalog<CatalogPage>('products?page=' + page + '&page_size=100')
    for (const item of result.items) {
      routes.push({ url: siteUrl + '/products/' + encodeURIComponent(item.slug), lastModified: new Date(item.updated_at) })
      if (item.category?.slug) collections.add(item.category.slug)
    }
    page += 1
  } while ((page - 1) * result.page_size < result.total)
  for (const slug of collections) routes.push({ url: siteUrl + collectionPath(slug) })
  return routes
}
