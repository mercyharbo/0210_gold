import { privateRobots } from '@/lib/seo'
import type { Metadata } from 'next'

import { CheckoutForm } from './checkout-form'

export const metadata: Metadata = {
  title: 'Checkout',
  robots: privateRobots,
}

export default function CheckoutPage() {
  return <CheckoutForm />
}
