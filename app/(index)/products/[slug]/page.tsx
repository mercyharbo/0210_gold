import { publicMetadata } from '@/lib/seo'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CatalogProductDetail } from '@/components/catalog/product-detail'
import { productSummary } from '@/lib/catalog/product-information'
import { CatalogReadError, readCatalog } from '@/lib/catalog/server'
import type { CatalogProduct } from '@/types/catalog'

async function getProduct(slug: string) {
  try {
    return await readCatalog<CatalogProduct>(`products/${encodeURIComponent(slug)}`)
  } catch (error) {
    if (error instanceof CatalogReadError && error.status === 404) notFound()
    throw error
  }
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const product = await getProduct((await params).slug)
  const description = productSummary(product)
  const metadata = publicMetadata(product.name, description, `/products/${product.slug}`)

  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      title: product.name,
      description,
      images: product.images.map((image) => ({ url: image.url, alt: image.alt })),
    },
  }
}
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const product = await getProduct((await params).slug)
  const description = productSummary(product)
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: product.images.map((image) => image.url),
    description: description || undefined,
    sku: typeof product.sku === 'string' ? product.sku.trim() || undefined : undefined,
    ...(product.pricing_type === 'fixed' && !product.uses_gold_options &&
      product.display_price.available && product.display_price.amount !== null
      ? {
          offers: {
            '@type': 'Offer',
            priceCurrency: 'NGN',
            price: product.display_price.amount,
          },
        }
      : {}),
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <CatalogProductDetail product={product} />
    </>
  )
}
