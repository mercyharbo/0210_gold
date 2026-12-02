import type { Metadata } from 'next'

import { OrderConfirmation } from '@/components/orders/order-confirmation'
import { privateRobots } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Order confirmation',
  description: 'Review your 0210 Gold order confirmation and next steps.',
  robots: privateRobots,
  alternates: { canonical: null },
}

export default function OrderConfirmationPage() {
  return <OrderConfirmation />
}
