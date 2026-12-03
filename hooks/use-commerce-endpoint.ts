'use client'

import { useApiRead } from './use-api-read'
import type { CheckoutOrder, CheckoutType } from '@/types/commerce'

export function useCheckoutOrder(orderId: string | null, checkoutType: CheckoutType, polling = false) {
  return useApiRead<CheckoutOrder>(
    orderId ? `/api/orders/${encodeURIComponent(orderId)}?checkout_type=${checkoutType}` : null,
    {
      shouldRetryOnError: false,
      revalidateOnFocus: false,
      refreshInterval: polling ? (response) => (response?.data?.status === 'awaiting_payment' ? 5000 : 0) : 0,
    },
  )
}
