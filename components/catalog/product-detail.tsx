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
import { ProductHighlights } from './product-highlights'
import { ProductInformation } from './product-information'
import { ProductReviews } from './product-reviews'
import { ProductOptions } from './product-options'
import { ProductPurchaseControls } from './product-purchase-controls'
import { useStoreAnalytics } from '@/stores/hooks/use-store-analytics'
import { trackEcommerce } from '@/lib/analytics/events'
import { catalogAnalyticsItem } from '@/lib/analytics/items'
import { productSummary } from '@/lib/catalog/product-information'
import { validRangeWeight } from '@/lib/catalog/weight-selection'

export function CatalogProductDetail({ product }: { product: CatalogProduct }) {
  const { productId, karat, goldOptionId, weight, select, reset } = useStoreProduct()
  const selectedKarat = productId === product.id ? karat : null
  const { ready } = useStoreAnalytics()

  useEffect(() => {
    if (ready) {
      trackEcommerce('view_item', [catalogAnalyticsItem(product)], undefined, `product:${product.id}`)
    }
  }, [product, ready])

  // FastAPI owns option prices; the purchase control validates the complete proposed bag.
  const selectedOption = productId === product.id ? goldOptionId : null
  const maximum = product.gold_options?.find((row) => row.id === selectedOption)?.max_weight_grams
  const validWeight = maximum == null || validRangeWeight(weight, maximum)
  const summary = productSummary(product)
  const { data, error, isValidating, mutate } = useCatalogPrice(
    product.slug, selectedKarat, selectedOption, maximum != null && validWeight ? Number(weight) : null, validWeight,
  )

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

      <div className='grid min-w-0 gap-8 lg:grid-cols-2 lg:items-start lg:gap-16'>
        <ProductGallery key={product.id} images={product.images} productName={product.name} />

        <div className='flex min-w-0 flex-col gap-7 lg:sticky lg:top-28'>
          <div className='flex flex-col gap-4'>
            {product.label && <p className='text-xs font-medium capitalize text-primary'>{product.label}</p>}

            <h1 className='wrap-break-words text-[28px] font-medium leading-tight md:text-[34px]'>
              {product.name}
            </h1>

            <div aria-live='polite' aria-busy={isValidating} className='flex flex-col gap-2'>
              <p className='text-xl'>
                {!validWeight ? 'Choose a valid weight' : (selectedKarat || selectedOption) && !data?.data ? 'Calculating price…' : (
                  <CatalogPriceLabel
                    price={data?.data ?? product.display_price}
                    starting={product.pricing_type === 'starting_from' && (product.uses_gold_options ? !selectedOption : !selectedKarat)}
                  />
                )}
              </p>
            </div>

            <ApiFeedback
              message={error?.message}
              error
              onRetry={() => void mutate()}
              isRetrying={isValidating}
            />

            {summary && (
              <p className='whitespace-pre-line break-words text-sm leading-7'>{summary}</p>
            )}

            <ProductHighlights highlights={product.key_highlights} />
          </div>

          <div className='flex min-w-0 flex-col gap-3'>
            <ProductOptions product={product} />
            <ProductPurchaseControls
              product={product}
              price={selectedKarat ? data?.data : (data?.data ?? product.display_price)}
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
        </div>
      </div>
      <ProductReviews productId={product.id} productSlug={product.slug} />
    </section>
  )
}
