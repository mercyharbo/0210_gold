'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function ProductError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Product details'
      message='We could not load this product. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
