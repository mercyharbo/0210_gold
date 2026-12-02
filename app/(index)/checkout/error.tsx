'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function CheckoutError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Checkout'
      message='We could not load checkout. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
