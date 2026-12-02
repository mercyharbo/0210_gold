'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function CollectionsError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Our collections'
      message='We could not load the collections. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
