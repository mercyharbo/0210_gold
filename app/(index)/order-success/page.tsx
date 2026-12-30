import type { Metadata } from 'next'

import { OrderConfirmation } from '@/components/orders/order-confirmation'
import { paymentLink } from '@/lib/commerce/payment-status'
import { privateRobots } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Order confirmation',
  description: 'Review your 0210 Gold order confirmation and next steps.',
  robots: privateRobots,
  alternates: { canonical: null },
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ order_id?: string | string[]; checkout_type?: string | string[] }>
}) {
  const params = await searchParams
  const { orderId, checkoutType } = paymentLink(params.order_id, params.checkout_type)

  return (
    <OrderConfirmation key={orderId + ':' + checkoutType} orderId={orderId} checkoutType={checkoutType} />
  )
}
