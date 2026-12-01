import { privateRobots } from '@/lib/seo'
import type { Metadata } from 'next'

import { CartContent } from '@/components/cart/cart-content'

export const metadata: Metadata = {
  title: 'Your bag',
  robots: privateRobots,
}

export default function CartPage() {
  return <CartContent />
}
