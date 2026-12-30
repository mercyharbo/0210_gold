import { publicMetadata } from '@/lib/seo'

import { CatalogBrowse } from '@/components/catalog/browse'
import { readBrowseContent } from '@/lib/catalog/browse'
import { parseShopQuery, shopFields, type BrowseSearchParams } from '@/lib/catalog/browse-query'

export async function generateMetadata({ searchParams }: {
  searchParams: Promise<BrowseSearchParams>
}) {
  const filters = await searchParams
  const { query, serverProductResults } = await readBrowseContent(searchParams, parseShopQuery)
  const filtered = Boolean(filters.q || filters.category || filters.sort || shopFields.some((key) => filters[key]) ||
    (filters.page && filters.page !== query.page) || !serverProductResults?.items.length)
  const paginated = !filtered && query.page !== '1'
  return publicMetadata(
    'Shop gold jewellery' + (paginated ? ' – Page ' + query.page : ''),
    'Explore the 0210 Gold jewellery collection.',
    paginated ? '/shop?page=' + query.page : '/shop',
    filtered,
  )
}

export default async function ShopPage({ searchParams }: {
  searchParams: Promise<BrowseSearchParams>
}) {
  const catalogContent = await readBrowseContent(searchParams, parseShopQuery)

  return <CatalogBrowse {...catalogContent} catalogPath='/shop' />
}
