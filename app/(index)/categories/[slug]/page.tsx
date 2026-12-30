import { notFound } from 'next/navigation'
import { CatalogBrowse } from '@/components/catalog/browse'
import { readBrowseContent } from '@/lib/catalog/browse'
import { parseShopQuery, shopFields, type BrowseSearchParams } from '@/lib/catalog/browse-query'
import { collectionOptionsSchema } from '@/lib/catalog/public-collections'
import { collectionHref } from '@/lib/catalog/collection'
import { publicMetadata } from '@/lib/seo'

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<BrowseSearchParams>
}

async function loadCollection({ params, searchParams }: Props) {
  const { slug } = await params
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 180) notFound()
  const filters = await searchParams
  const content = await readBrowseContent(searchParams, parseShopQuery, slug)
  const { query } = content
  if (content.categoriesLoadError) throw new Error('Collections temporarily unavailable')
  const category = content.categories.find((item) => item.slug === slug && item.is_active)
  if (!category) notFound()
  const results = content.serverProductResults
  if (results && query.page !== '1' && !results.items.length) notFound()
  const description = category.description?.trim() || 'Explore the ' + category.name + ' collection from 0210 Gold.'
  return { content, category, description, filters }
}

export async function generateMetadata(props: Props) {
  const { content, category, description, filters } = await loadCollection(props)
  const { query, serverProductResults } = content
  const filtered = Boolean(
    filters.q || filters.sort || filters.category || shopFields.some((key) => filters[key]) ||
    (filters.page && filters.page !== query.page) || !serverProductResults?.items.length,
  )
  const page = filtered ? '1' : query.page
  const canonical = collectionHref(category.slug, { category: category.slug, page, q: '', sort: 'newest' })
  const title = page === '1' ? category.name : category.name + ' – Page ' + page
  return publicMetadata(title, description, canonical, filtered)
}

export default async function CollectionPage(props: Props) {
  const { content, category, description } = await loadCollection(props)
  const options = collectionOptionsSchema.safeParse(category.filter_options)

  return (
    <CatalogBrowse
      {...content}
      catalogPath='/shop'
      collection={{
        slug: category.slug,
        heading: category.name,
        description,
        options: options.success ? options.data : undefined,
      }}
    />
  )
}
