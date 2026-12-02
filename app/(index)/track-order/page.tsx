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

export default function TrackOrderPage() {
  return <OrderTracking />
}
