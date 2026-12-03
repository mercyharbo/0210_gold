'use client'

import { useEffect } from 'react'
import { trackEcommerce } from '@/lib/analytics/events'
import { pricedAnalyticsItem } from '@/lib/analytics/items'
import { clearCheckoutRecovery } from '@/lib/commerce/recovery'
import { useCart } from '@/stores/hooks/use-cart'
import type { CheckoutOrder } from '@/types/commerce'

export function VerifiedOrderEffects({ order }: { order: CheckoutOrder }) {
  const { removePurchasedItems, hasCompletedOrder } = useCart()

  useEffect(() => {
    if (['paid', 'cancelled', 'expired'].includes(order.status)) clearCheckoutRecovery(order.id)
    if (order.status !== 'paid' || hasCompletedOrder(order.id)) return
    removePurchasedItems(order.id, order.items)
    trackEcommerce(
      'purchase',
      order.items.map(pricedAnalyticsItem),
      undefined,
      'purchase:' + order.id,
      order.total,
      { checkout_type: order.checkout_type, transaction_id: order.id },
    )
  }, [order, removePurchasedItems, hasCompletedOrder])

  return null
}
