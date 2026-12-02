'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function NewArrivalsError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='New Arrivals'
      message='We could not load new arrivals. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
