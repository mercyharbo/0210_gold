'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function OrderTrackingError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Track your order'
      message='We could not display order tracking. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
