import type { Metadata } from 'next'
import { OrderTracking } from '@/components/orders/order-tracking'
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
  const reference = typeof query.order_id === 'string' ? query.order_id : ''
  const checkoutType = query.checkout_type === 'guest' ? 'guest' : 'signed_in'

  return (
    <OrderTracking
      key={`${reference}:${checkoutType}`}
      initialReference={reference}
      initialCheckoutType={checkoutType}
    />
  )
}
