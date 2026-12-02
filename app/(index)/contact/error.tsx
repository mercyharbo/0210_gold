'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function ContactError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Contact us'
      message='We could not load contact information. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
