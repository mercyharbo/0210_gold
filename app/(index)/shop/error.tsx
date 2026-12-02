'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function ShopError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Shop'
      message='We could not load the shop. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
