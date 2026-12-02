'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function HomeError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='0210 Gold'
      message='We could not load the storefront. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
