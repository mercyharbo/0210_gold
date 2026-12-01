import type { Metadata } from 'next'
import { TrackOrderClient } from './track-order-client'

export const metadata: Metadata = {
  title: 'Track Order & Waybill Progress',
  description:
    'Track your live gold jewellery order status, dispatch updates, and delivery progress at 0210 Gold.',
  robots: { index: false, follow: false },
  alternates: { canonical: null },
  openGraph: {
    title: 'Track Order & Waybill Progress | 0210 Gold',
    description:
      'Track your live gold jewellery order status, dispatch updates, and delivery progress at 0210 Gold.',
    url: '/track-order',
  },
}

export default function TrackOrderPage() {
  return <TrackOrderClient />
}
