'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function PaymentStatusError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Payment status'
      message='We could not display payment status. This does not establish a payment outcome.'
      onRetry={unstable_retry}
    />
  )
}
