'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function ProfileError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='My account'
      message='We could not load your account. Please try again.'
      onRetry={unstable_retry}
    />
  )
}
