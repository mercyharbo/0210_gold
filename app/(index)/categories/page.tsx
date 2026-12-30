import { publicMetadata } from '@/lib/seo'

import { CatalogCollections } from '@/components/catalog/collections'
import { readCatalog } from '@/lib/catalog/server'
import { publicCollections } from '@/lib/catalog/public-collections'

async function readCollections() {
  return publicCollections(await readCatalog<unknown>('categories'))
}

export async function generateMetadata() {
  const categories = await readCollections()

  return publicMetadata(
    'Collections',
    'Explore 0210 Gold collections and browse jewellery by category.',
    '/categories',
    categories.length === 0,
  )
}

export default async function CollectionsPage() {
  const categories = await readCollections()
  return <CatalogCollections categories={categories} />
}
