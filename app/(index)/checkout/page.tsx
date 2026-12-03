import { privateRobots } from '@/lib/seo'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ownedOrderHref } from '@/lib/commerce/recovery'

import { CheckoutForm } from './checkout-form'

export const metadata: Metadata = {
  title: 'Checkout',
  robots: privateRobots,
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ order_id?: string | string[]; checkout_type?: string | string[] }>
}) {
  const params = await searchParams
  if (typeof params.order_id === 'string') {
    redirect(
      ownedOrderHref(
        '/payment-status',
        params.order_id,
        params.checkout_type === 'guest' ? 'guest' : 'signed_in',
      ),
    )
  }
  return <CheckoutForm />
}
