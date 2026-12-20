'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useTransition } from 'react'

import { HomeProductCard } from '@/components/home/product-card'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useCatalogProducts } from '@/hooks/use-catalog-endpoint'
import { collectionHref } from '@/lib/catalog/collection'
import { catalogPageCopy } from '@/lib/catalog/browse-copy'
import {
  browseHref,
  clearBrowseFilters,
  type BrowsePath,
  type BrowseQuery,
} from '@/lib/catalog/browse-query'
import { useStoreCatalog } from '@/stores/hooks/use-store-catalog'
import type { CatalogCategory, CatalogPage } from '@/types/catalog'

import { useAnalyticsImpression } from '@/hooks/use-analytics-impression'
import { trackEcommerce } from '@/lib/analytics/events'
import { catalogAnalyticsItem } from '@/lib/analytics/items'
import { CatalogFilters } from './filters'
import { CatalogPagination } from './pagination'
import { CatalogProductsLoading } from './products-loading'
import { CatalogSort } from './sort'

export function CatalogBrowse({
  serverProductResults,
  categories,
  query,
  catalogPath,
  collection,
  productsLoadError,
  categoriesLoadError,
}: {
  serverProductResults?: CatalogPage
  categories: CatalogCategory[]
  query: BrowseQuery
  catalogPath: BrowsePath
  collection?: { slug: string; heading: string; description: string }
  productsLoadError?: string
  categoriesLoadError?: string
}) {
  const router = useRouter()
  const [isNavigating, startTransition] = useTransition()
  const { reset } = useStoreCatalog()

  const productQueryString = new URLSearchParams(query).toString()
  const {
    data: productsResponse,
    error: productsError,
    isLoading,
    isValidating,
    mutate,
  } = useCatalogProducts(productQueryString, serverProductResults)

  // Render server-loaded products immediately; SWR owns subsequent refreshes.
  const productResults = productsResponse?.data ?? serverProductResults
  const isUpdatingProducts = isNavigating || isValidating
  const showProductLoading = isNavigating || (isLoading && !productResults)
  const { heading, description } = collection ?? catalogPageCopy[catalogPath]
  const analyticsList = catalogPath === '/shop' ? 'shop' : 'new_arrivals'
  const productIds =
    productResults?.items.map((product) => product.id).join(',') || ''
  const impressionKey = `list:${analyticsList}:${productQueryString}:${productIds}`
  const impressionRef = useAnalyticsImpression(() => {
    if (!showProductLoading) {
      trackEcommerce(
        'view_item_list',
        productResults?.items.map(catalogAnalyticsItem) || [],
        analyticsList,
        impressionKey,
      )
    }
  }, `${impressionKey}:${showProductLoading}`)

  useEffect(() => {
    reset()
  }, [catalogPath, productQueryString, reset])

  function destination(values: BrowseQuery) {
    if (collection && values.category === collection.slug) return collectionHref(collection.slug, values)
    if (catalogPath === '/shop' && !values.q && !values.category && values.sort === 'newest') {
      return values.page === '1' ? '/shop' : '/shop?page=' + values.page
    }
    return browseHref(catalogPath, values)
  }

  function handleNavigateCatalog(values: BrowseQuery) {
    startTransition(() => {
      router.push(destination(values))
    })
  }

  return (
    <section className='flex w-full flex-col gap-12 px-6 pb-12 pt-10 md:gap-16'>
      <div className='flex flex-col gap-4'>
        <h1 className='text-2xl font-semibold leading-tight md:text-4xl'>
          {heading}
        </h1>

        <p className='max-w-130 text-sm'>{description}</p>
      </div>

      <div
        className='flex min-w-0 flex-col gap-6'
        aria-busy={isUpdatingProducts}
      >
        <div className='flex flex-wrap items-center justify-between gap-4'>
          <CatalogSort
            value={query.sort}
            disabled={isUpdatingProducts}
            onValueChange={(sort) =>
              handleNavigateCatalog({ ...query, sort, page: '1' })
            }
          />

          <CatalogFilters
            query={query}
            categories={categories}
            categoriesLoadError={categoriesLoadError}
            busy={isUpdatingProducts}
            onApply={handleNavigateCatalog}
          />
        </div>

        <ApiFeedback
          message={
            isNavigating
              ? undefined
              : productsError?.message ||
                (!productResults ? productsLoadError : undefined)
          }
          error
          onRetry={() => {
            void mutate()
          }}
          isRetrying={isValidating}
        />

        {showProductLoading && <CatalogProductsLoading />}

        {productResults && !showProductLoading && (
          <>
            {!!productResults.items.length && (
              <div className='flex flex-col gap-6'>
                <h2 className='sr-only'>Products</h2>

                <div
                  ref={impressionRef}
                  className='grid grid-cols-1 gap-x-4 gap-y-8 md:grid-cols-2 lg:grid-cols-4'
                >
                  {productResults.items.map((product) => (
                    <HomeProductCard
                      key={product.id}
                      product={product}
                      analyticsList={analyticsList}
                      imageSizes='(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 25vw'
                    />
                  ))}
                </div>
              </div>
            )}

            {!productResults.items.length && (
              <div className='flex flex-col items-start gap-4 py-12'>
                <h2 className='text-xl font-medium'>No pieces to show yet</h2>
                <p className='text-sm'>
                  Try another search or visit again as our collection grows.
                </p>

                {(query.q || query.category) && (
                  <Button
                    variant='link'
                    className='h-auto p-0 text-foreground'
                    onClick={() =>
                      handleNavigateCatalog(clearBrowseFilters(query))
                    }
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            )}

            <CatalogPagination
              productResults={productResults}
              pageHref={(page) => destination({ ...query, page: String(page) })}
            />
          </>
        )}
      </div>
    </section>
  )
}
