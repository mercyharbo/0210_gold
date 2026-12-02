import type { Metadata } from 'next'

import { PaymentStatus } from '@/components/orders/payment-status'
import { privateRobots } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Payment status',
  description: 'Review the payment status of your 0210 Gold order.',
  robots: privateRobots,
  alternates: { canonical: null },
}

export default function PaymentStatusPage() {
  return <PaymentStatus />
}
