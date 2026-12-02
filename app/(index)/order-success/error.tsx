'use client'

import { StorefrontPageError, type PageErrorProps } from '@/components/storefront/page-error'

export default function OrderConfirmationError({ unstable_retry }: PageErrorProps) {
  return (
    <StorefrontPageError
      heading='Order confirmation'
      message='We could not display this page. This does not confirm or change an order.'
      onRetry={unstable_retry}
    />
  )
}
