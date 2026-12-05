'use client'

import { useState } from 'react'

import { useProductReviews } from '@/hooks/use-catalog-endpoint'
import { useAccountProfile } from '@/hooks/use-account-endpoint'
import { ProductReviewForm } from './product-review-form'
import { ProductReviewList } from './product-review-list'

export function ProductReviews({ productId, productSlug }: {
  productId: string
  productSlug: string
}) {
  // Pairing the page with its slug resets to page one when the product changes.
  const [selectedPage, setSelectedPage] = useState({ slug: productSlug, page: 1 })
  const page = selectedPage.slug === productSlug ? selectedPage.page : 1

  const { data, error, isLoading, isValidating, mutate } = useProductReviews(productSlug, page)
  const account = useAccountProfile()

  return (
    <section aria-labelledby='product-reviews-heading' className='flex min-w-0 flex-col gap-6 border-t border-gray-200 pt-8'>
      <div className='flex flex-col gap-2'>
        <h2 id='product-reviews-heading' className='text-2xl font-semibold'>Customer reviews</h2>
        <p className='text-sm leading-6'>Read experiences from customers who purchased this piece.</p>
      </div>

      <ProductReviewList
        reviewResults={data?.data}
        isLoading={isLoading}
        isRetrying={isValidating}
        errorMessage={error?.message}
        onRetry={() => void mutate().catch(() => undefined)}
        onPageChange={(nextPage) => setSelectedPage({ slug: productSlug, page: nextPage })}
      />

      <ProductReviewForm key={`${productId}:${account.data?.data?.id ?? 'guest'}`} productId={productId} />
    </section>
  )
}
