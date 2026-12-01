import { publicMetadata } from '@/lib/seo'

import { CatalogBrowse } from '@/components/catalog/browse'
import { readBrowseContent } from '@/lib/catalog/browse'
import type { BrowseSearchParams } from '@/lib/catalog/browse-query'

export async function generateMetadata({ searchParams }: {
  searchParams: Promise<BrowseSearchParams>
}) {
  const filters = await searchParams
  const filtered = ['q', 'category', 'sort', 'page'].some((key) => Boolean(filters[key]))

  return publicMetadata('Shop gold jewellery', 'Explore the FM LUXE gold jewellery collection.', '/shop', filtered)
}

export default async function ShopPage({ searchParams }: {
  searchParams: Promise<BrowseSearchParams>
}) {
  const catalogContent = await readBrowseContent(searchParams)

  return <CatalogBrowse {...catalogContent} catalogPath='/shop' />
}
