'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function CartError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Your bag'
      message='We could not load your bag. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
