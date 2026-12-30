import { publicMetadata } from '@/lib/seo'

import { CatalogBrowse } from '@/components/catalog/browse'
import { readBrowseContent } from '@/lib/catalog/browse'
import { parseShopQuery, shopFields, type BrowseSearchParams } from '@/lib/catalog/browse-query'

export async function generateMetadata({ searchParams }: {
  searchParams: Promise<BrowseSearchParams>
}) {
  const filters = await searchParams
  const filtered = ['q', 'category', 'sort', 'page', ...shopFields].some((key) => Boolean(filters[key]))

  return publicMetadata(
    'New arrivals',
    'Explore the latest additions to the 0210 Gold jewellery collection.',
    '/new-arrivals',
    filtered,
  )
}

export default async function NewArrivalsPage({
  searchParams,
}: {
  searchParams: Promise<BrowseSearchParams>
}) {
  const catalogContent = await readBrowseContent(searchParams, parseShopQuery)

  return <CatalogBrowse {...catalogContent} catalogPath='/new-arrivals' />
}
