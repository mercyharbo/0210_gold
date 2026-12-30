import type { Metadata } from 'next'
import { OrderTracking } from '@/components/orders/order-tracking'
import { paymentLink } from '@/lib/commerce/payment-status'
import { privateRobots } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Track your order',
  description:
    'Find order tracking and delivery support for your 0210 Gold purchase.',
  robots: privateRobots,
  alternates: { canonical: null },
}

export default async function TrackOrderPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const query = await searchParams
  const { orderId, checkoutType } = paymentLink(query.order_id, query.checkout_type)
  const reference = orderId ?? ''

  return (
    <OrderTracking
      key={`${reference}:${checkoutType}`}
      initialReference={reference}
      initialCheckoutType={checkoutType}
    />
  )
}
