'use client'

import { HomeProductCard } from '@/components/home/product-card'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useAnalyticsImpression } from '@/hooks/use-analytics-impression'
import { useProductRecommendations } from '@/hooks/use-catalog-endpoint'
import { trackEcommerce } from '@/lib/analytics/events'
import { catalogAnalyticsItem } from '@/lib/analytics/items'

export function ProductRecommendations({ slug }: { slug: string }) {
  const { data, error, mutate, isValidating } = useProductRecommendations(slug)
  // The recommendations endpoint returns only in-stock, purchasable products in curated order.
  const products = data?.data ?? []
  const productIds = products.map((item) => item.id)
  const identity = `recommendations:${slug}:${productIds}`
  const impression = useAnalyticsImpression(() => {
    if (products.length) trackEcommerce('view_item_list', products.map(catalogAnalyticsItem), 'recommendations', identity)
  }, identity)

  if (error && !products.length) {
    return <ApiFeedback error message={error.message} onRetry={() => void mutate()} isRetrying={isValidating} />
  }
  if (!products.length) return null

  return (
    <section aria-labelledby='recommendations-title' className='flex flex-col gap-6'>
      <h2 id='recommendations-title' className='text-2xl font-medium'>You may also like</h2>
      <div ref={impression} className='grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6'>
        {products.map(product => (
          <HomeProductCard
            key={product.id}
            product={{ ...product, in_stock: true }}
            visibleProductIds={productIds}
            analyticsList='recommendations'
          />
        ))}
      </div>
    </section>
  )
}
