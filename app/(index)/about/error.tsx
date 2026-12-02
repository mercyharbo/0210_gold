'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function AboutError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='About 0210 Gold'
      message='We could not load the About page. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
