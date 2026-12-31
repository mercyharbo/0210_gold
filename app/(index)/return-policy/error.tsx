'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function ReturnPolicyError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Returns and refunds'
      message='We could not load this information. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
