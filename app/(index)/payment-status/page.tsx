import type { Metadata } from 'next'

import { PaymentStatus } from '@/components/orders/payment-status'
import { paymentLink } from '@/lib/commerce/payment-status'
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
  const { orderId, checkoutType } = paymentLink(params.order_id, params.checkout_type)

  return <PaymentStatus key={orderId + ':' + checkoutType} orderId={orderId} checkoutType={checkoutType} />
}
