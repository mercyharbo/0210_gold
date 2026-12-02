'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function ShippingError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Shipping information'
      message='We could not load this information. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
