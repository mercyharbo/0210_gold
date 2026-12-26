'use client'

import { useAdminAccess, useAdminProduct } from '@/hooks/use-admin-endpoint'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { productPermissions } from '@/lib/products/admin-list'
import { ProductDetailsLoading } from './product-details-loading'
import { ProductHeader, ProductSummary } from './details/product-header'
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
    <section className='flex min-w-0 flex-col gap-6'>
      <ProductHeader product={product} canEdit={canEdit} />
      <div className='grid min-w-0 items-start gap-6 lg:grid-cols-2'>
        <ProductGallery key={product.id} product={product} />
        <ProductSummary product={product} />
        <ProductPricing product={product} />
        <ProductInventory product={product} />
      </div>
      <ProductGoldOptions product={product} />
      <ProductVariants product={product} />
      <div className='grid min-w-0 items-start gap-6 lg:grid-cols-2'>
        <ProductDescriptions product={product} />
        <ProductSpecifications product={product} />
      </div>
      <ProductGuides product={product} />
      <ProductRelatedItems product={product} />
    </section>
  )
}
