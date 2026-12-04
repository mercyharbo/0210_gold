'use client'

import { useApiRead } from './use-api-read'
import type { CheckoutOrder, CheckoutType } from '@/types/commerce'
import { accountOrderSchema } from '@/lib/validations/account-order'

export function checkoutOrderKey(orderId: string, checkoutType: CheckoutType) {
  return `/api/orders/${encodeURIComponent(orderId)}?checkout_type=${checkoutType}`
}

export function useCheckoutOrder(orderId: string | null, checkoutType: CheckoutType, polling?: boolean) {
  return useApiRead<CheckoutOrder>(orderId ? checkoutOrderKey(orderId, checkoutType) : null, {
    schema: accountOrderSchema,
    shouldRetryOnError: false,
    revalidateOnFocus: false,
    ...(polling === undefined ? {} : {
      refreshWhenHidden: false,
      refreshInterval: polling ? (response: { data?: CheckoutOrder } | undefined) => (response?.data?.status === 'awaiting_payment' ? 5000 : 0) : 0,
    }),
  })
}
