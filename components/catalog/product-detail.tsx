'use client'

import Link from '@/components/storefront/navigation-link'
import { useEffect } from 'react'
import { ChevronRight } from 'lucide-react'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { useCatalogPrice } from '@/hooks/use-catalog-endpoint'
import { useStoreProduct } from '@/stores/hooks/use-store-product'
import type { CatalogProduct } from '@/types/catalog'

import { CatalogPriceLabel } from './price'
import { ProductGallery } from './product-gallery'
import { ProductDetailLayout, ProductIntro } from './product-detail-layout'
import { ProductInformation } from './product-information'
import { ProductReviews } from './product-reviews'
import { ProductOptions } from './product-options'
import { ProductPurchaseControls } from './product-purchase-controls'
import { useStoreAnalytics } from '@/stores/hooks/use-store-analytics'
import { trackEcommerce } from '@/lib/analytics/events'
import { catalogAnalyticsItem } from '@/lib/analytics/items'
import { selectedVariant, selectionImages } from '@/lib/catalog/product-selection'
import { ProductRecommendations } from './product-recommendations'
import { validRangeWeight } from '@/lib/catalog/weight-selection'

export function CatalogProductDetail({ product }: { product: CatalogProduct }) {
  const { productId, size, color, karat, goldOptionId, weight, select, reset } = useStoreProduct()
  const selectedKarat = productId === product.id ? karat : null
  const { ready } = useStoreAnalytics()

  useEffect(() => {
    if (ready) {
      trackEcommerce('view_item', [catalogAnalyticsItem(product)], undefined, `product:${product.id}`)
    }
  }, [product, ready])

  // FastAPI owns option prices; the purchase control validates the complete proposed bag.
  const variant = productId === product.id ? selectedVariant(product, size, color) : undefined
  const images = selectionImages(product, variant)
  const selectedOption = productId === product.id ? goldOptionId : null
  const maximum = product.gold_options?.find((row) => row.id === selectedOption)?.max_weight_grams
  const validWeight = maximum == null || validRangeWeight(weight, maximum)
  const { data, error, isValidating, mutate } = useCatalogPrice(
    product.slug, selectedKarat, selectedOption, maximum != null && validWeight ? Number(weight) : null, validWeight, variant?.id,
  )

  const exact = Boolean(variant || selectedOption || (selectedKarat && !product.uses_gold_options))
  const incompleteVariant = productId === product.id && product.variant_revision > 0 && (size || color) && !variant
  const price = data?.data ?? (exact || selectedKarat ? undefined : product.display_price)
  const breakdown = exact && validWeight && price?.available && !error ? price.breakdown : null

  function displayPrice() {
    if (incompleteVariant) return 'Select a size and color for the price'
    if (!validWeight) return 'Choose a valid weight'
    if (error) return 'Price unavailable'
    if (!price) return 'Calculating price…'

    return (
      <span className='inline-flex flex-wrap items-center gap-2'>
        <CatalogPriceLabel price={price} starting={product.pricing_type === 'starting_from' && !exact} />
        {isValidating && <span className='text-xs text-gray-600'>Updating…</span>}
      </span>
    )
  }

  useEffect(() => {
    select({ productId: product.id, karat: null, size: null, color: null, goldOptionId: null, weight: '1' })

    return reset
  }, [product.id, select, reset])

  return (
    <section className='mx-auto flex w-full max-w-screen-2xl flex-col gap-8 px-5 py-8 sm:px-8 lg:gap-10 lg:px-12 lg:py-12'>
      <nav aria-label='Breadcrumb' className='min-w-0'>
        <ol className='flex flex-wrap items-center gap-2 text-sm'>
          <li>
            <Link href='/shop' className='transition-colors hover:text-primary'>
              Shop
            </Link>
          </li>
          <li aria-hidden='true'>
            <ChevronRight className='size-3' />
          </li>
          <li>
            <Link
              href={`/categories/${encodeURIComponent(product.category.slug)}`}
              className='transition-colors hover:text-primary'
            >
              {product.category.name}
            </Link>
          </li>
          <li aria-hidden='true'>
            <ChevronRight className='size-3' />
          </li>
          <li aria-current='page' className='wrapbreak-words text-foreground'>
            {product.name}
          </li>
        </ol>
      </nav>

      <ProductDetailLayout
        gallery={<ProductGallery key={variant?.id ?? product.id} images={images} productName={product.name} />}
      >
        <ProductIntro
          product={product}
          pending={isValidating}
          price={displayPrice()}
          feedback={(
            <ApiFeedback
              message={error?.message}
              error
              onRetry={() => void mutate()}
              isRetrying={isValidating}
            />
          )}
        />

        <div className='flex min-w-0 flex-col gap-3'>
          <ProductOptions product={product} />
          {breakdown && (
            <p className='text-sm text-gray-700'>
              {breakdown.karat.toUpperCase()} · {breakdown.weight_grams} g at ₦{breakdown.selling_rate_per_gram} per gram
            </p>
          )}
          <ProductPurchaseControls
            product={product}
            key={product.id}
            price={price}
            pricePending={!validWeight || isValidating || Boolean(error)}
          />
        </div>

        <ProductInformation product={product} />

        <p className='text-sm'>
          Have a question about this piece?{' '}
          <Link href='/contact' className='text-foreground underline underline-offset-4 hover:text-primary'>
            Contact us
          </Link>
        </p>
      </ProductDetailLayout>
      <ProductRecommendations slug={product.slug} />
      <ProductReviews productId={product.id} productSlug={product.slug} />
    </section>
  )
}
