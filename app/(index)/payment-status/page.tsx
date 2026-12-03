import type { Metadata } from 'next'

import { PaymentStatus } from '@/components/orders/payment-status'
import { privateRobots } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Payment status',
  description: 'Review the payment status of your 0210 Gold order.',
  robots: privateRobots,
  alternates: { canonical: null },
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ order_id?: string | string[]; checkout_type?: string | string[] }>
}) {
  const params = await searchParams
  const orderId = typeof params.order_id === 'string' ? params.order_id : null
  const checkoutType = params.checkout_type === 'guest' ? 'guest' : 'signed_in'

  return <PaymentStatus key={orderId + ':' + checkoutType} orderId={orderId} checkoutType={checkoutType} />
}
