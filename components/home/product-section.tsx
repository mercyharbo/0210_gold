'use client'

import { useHomeProducts } from '@/hooks/use-home-endpoint'
import type { homeProductQueries } from '@/lib/catalog/home-queries'
import type { CatalogPage } from '@/types/catalog'
import { HomeProductCard } from './product-card'
import { useAnalyticsImpression } from '@/hooks/use-analytics-impression'
import { catalogAnalyticsItem } from '@/lib/analytics/items'
import { trackEcommerce } from '@/lib/analytics/events'
import type { AnalyticsList } from '@/types/analytics'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { HomeProductGridLoading } from './product-section-loading'

const sections = {
  arrivals: {
    id: 'new-arrivals',
    title: 'New Arrivals',
    empty:
      'Our next pieces are on their way. Explore 0210 Gold while we prepare the collection.',
  },
  necklaces: {
    id: 'featured-necklaces',
    title: 'Featured Necklaces',
    empty: 'Featured necklaces will appear here soon.',
  },
  featured: {
    id: 'featured-products',
    title: 'Featured Products',
    empty: 'Featured products will appear here soon.',
  },
}

export function HomeProductSection({
  section,
  initial,
}: {
  section: keyof typeof homeProductQueries
  initial?: CatalogPage
}) {
  const { data, error, isLoading, isValidating, mutate } = useHomeProducts(section, initial)
  const products = data?.data
  const { id, title, empty } = sections[section]
  const list: AnalyticsList = `home_${section}`
  const productIds = products?.items.map((product) => product.id) ?? []
  const impressionRef = useAnalyticsImpression(() => {
    trackEcommerce('view_item_list', products?.items.map(catalogAnalyticsItem) || [], list, `list:${list}:${productIds}`)
  }, `${list}:${productIds}`)

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className='flex scroll-mt-[106px] flex-col gap-8 px-6 py-8 md:gap-12 md:py-12'
    >
      <h2
        id={`${id}-title`}
        className='text-[28px] font-semibold leading-[1.4] md:text-[34px]'
      >
        {title}
      </h2>
      {error && (
        <ApiFeedback error message={error.message} onRetry={() => { void mutate() }} isRetrying={isValidating} />
      )}
      {isLoading && !products && (
        <div role='status' aria-busy='true' aria-label={`Loading ${title}`}>
          <span className='sr-only'>Loading jewellery...</span>
          <HomeProductGridLoading />
        </div>
      )}
      {!!products?.items.length && (
        <div ref={impressionRef} className='grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4'>
          {products.items.map((product) => (
            <HomeProductCard
              key={product.id}
              product={product}
              visibleProductIds={productIds}
              analyticsList={list}
            />
          ))}
        </div>
      )}
      {products && !products.items.length && (
        <p className='px-6 py-8 text-sm'>{empty}</p>
      )}
    </section>
  )
}
