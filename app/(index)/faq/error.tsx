'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function FaqError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Frequently asked questions'
      message='We could not load the FAQs. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
