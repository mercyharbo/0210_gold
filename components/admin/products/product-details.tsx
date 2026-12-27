'use client'

import { useAdminAccess, useAdminProduct } from '@/hooks/use-admin-endpoint'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { productPermissions } from '@/lib/products/admin-list'
import { ProductDetailsLoading } from './product-details-loading'
import { ProductIntro, ProductDetailLayout } from '@/components/catalog/product-detail-layout'
import { CatalogPriceLabel } from '@/components/catalog/price'
import { Accordion } from '@/components/ui/accordion'
import { ProductHeader, ProductActions, ProductSummary } from './details/product-header'
import { ProductGallery } from './details/product-gallery'
import { ProductPricing, ProductInventory } from './details/product-pricing'
import { ProductGoldOptions, ProductVariants } from './details/product-selections'
import { ProductDescriptions, ProductSpecifications, ProductGuides } from './details/product-content'
import { ProductRelatedItems } from './details/product-related-items'

export function ProductDetails({ id }: { id: string }) {
  const access = useAdminAccess()
  const canView = canOpenAdminPage(access.data?.data, '/admin/products')
  const read = useAdminProduct(canView ? id : null)
  const product = read.data?.data

  if (access.error || read.error) {
    const failed = access.error ? access : read
    return (
      <ApiFeedback
        error
        message={failed.error?.message || 'Product information is unavailable.'}
        onRetry={() => void failed.mutate().catch(() => undefined)}
        isRetrying={failed.isValidating}
      />
    )
  }
  if (access.isLoading || (canView && read.isLoading && !product)) return <ProductDetailsLoading />
  if (!canView) return <ApiFeedback error message='You do not have access to product details.' />
  if (!product || product.id !== id) {
    return (
      <ApiFeedback
        message='Product information is unavailable.'
        onRetry={() => void read.mutate().catch(() => undefined)}
        isRetrying={read.isValidating}
      />
    )
  }

  const canEdit = !access.isValidating && !read.isValidating && productPermissions(access.data?.data).edit

  return (
    <section className='mx-auto flex w-full max-w-screen-2xl min-w-0 flex-col gap-8 lg:gap-10'>
      <ProductHeader product={product} />
      <ProductDetailLayout gallery={<ProductGallery key={product.id} product={product} />}>
        <ProductIntro
          product={product}
          price={<CatalogPriceLabel price={product.display_price} starting={product.pricing_type === 'starting_from'} />}
        />
        <ProductActions product={product} canEdit={canEdit} />
        <Accordion
          key={product.id}
          type='single'
          collapsible
          defaultValue={product.display_price.available ? 'Product details' : 'Pricing'}
          className='border-y border-gray-200'
        >
          <ProductSpecifications product={product} />
          <ProductDescriptions product={product} />
          <ProductGuides product={product} />
          <ProductGoldOptions product={product} />
          <ProductVariants product={product} />
          <ProductPricing product={product} />
          <ProductInventory product={product} />
          <ProductSummary product={product} />
        </Accordion>
      </ProductDetailLayout>
      <ProductRelatedItems product={product} />
    </section>
  )
}
