import type { ReactNode } from 'react'
import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { formatServerMoney } from '@/lib/commerce/money'
import type { CartQuote, CheckoutQuote } from '@/types/commerce'

export function OrderSummary({
  context,
  pricing,
  isLoading = false,
  children,
}: {
  context: 'cart' | 'checkout'
  pricing?: CartQuote | CheckoutQuote
  isLoading?: boolean
  children?: ReactNode
}) {
  return (
    <aside
      aria-label='Order summary'
      aria-busy={isLoading}
      className='flex min-w-0 flex-col gap-6 bg-gray-50 p-5 sm:p-6 lg:sticky lg:top-28'
    >
      <h2 className='text-xl font-medium'>Order summary</h2>
      {isLoading && (
        <p role='status' className='text-sm'>
          Updating server prices…
        </p>
      )}
      {context === 'checkout' && pricing && (
        <ul className='flex max-h-96 flex-col gap-5 overflow-y-auto' aria-label='Order items'>
          {pricing.items.map((line, index) => (
            <li key={index} className='flex min-w-0 flex-col gap-2 text-sm'>
              <Link href={'/products/' + line.slug} className='wrap-anywhere font-medium hover:text-primary'>
                {line.name}
              </Link>
              <p className='wrap-anywhere text-xs text-gray-600'>
                {[line.karat, line.color, line.size].filter(Boolean).join(' / ')} · Quantity: {line.quantity}
              </p>
              <p className='wrap-anywhere'>{formatServerMoney(line.line_total)}</p>
            </li>
          ))}
        </ul>
      )}
      <dl className='flex flex-col gap-4 text-sm'>
        <div className='flex flex-wrap justify-between gap-2'>
          <dt>Subtotal</dt>
          <dd className='wrap-anywhere'>{formatServerMoney(pricing?.subtotal)}</dd>
        </div>
        <div className='flex flex-wrap justify-between gap-2'>
          <dt>Delivery</dt>
          <dd className='wrap-anywhere'>
            {pricing?.delivery != null
              ? formatServerMoney(pricing.delivery)
              : 'Calculated after shipping details'}
          </dd>
        </div>
        {pricing?.total != null && (
          <div className='flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-5 font-medium'>
            <dt>Total</dt>
            <dd className='wrap-anywhere'>{formatServerMoney(pricing.total)}</dd>
          </div>
        )}
      </dl>
      <p className='text-xs leading-5 text-gray-600'>
        Prices and delivery are calculated by the server. Availability is checked again before payment.
      </p>
      {context === 'cart' &&
        (pricing ? (
          <Button
            asChild
            className='h-12 rounded-none bg-secondary text-secondary-foreground hover:bg-primary'
          >
            <Link href='/checkout'>Continue to checkout</Link>
          </Button>
        ) : (
          <Button disabled className='h-12 rounded-none'>
            Continue to checkout
          </Button>
        ))}
      {children}
      <Link href='/contact' className='text-sm underline underline-offset-4 hover:text-primary'>
        Need help? Contact us
      </Link>
    </aside>
  )
}
