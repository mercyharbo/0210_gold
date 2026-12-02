'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function TermsError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Terms and Conditions'
      message='We could not load this information. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
