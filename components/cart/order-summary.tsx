import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { formatServerMoney } from '@/lib/commerce/money'
import type { CartQuote, CheckoutQuote } from '@/types/commerce'
import type { ReactNode } from 'react'

export function OrderSummary({
  context,
  pricing,
  isLoading = false,
  children,
  onAcceptPrices,
}: {
  context: 'cart' | 'checkout'
  pricing?: CartQuote | CheckoutQuote
  isLoading?: boolean
  children?: ReactNode
  onAcceptPrices?: () => void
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
          Updating summary...
        </p>
      )}

      {context === 'checkout' && pricing && (
        <ul
          className='flex max-h-96 flex-col gap-5 overflow-y-auto'
          aria-label='Order items'
        >
          {pricing.items.map((line, index) => (
            <li key={index} className='flex min-w-0 flex-col gap-2 text-sm'>
              <Link
                href={'/products/' + line.slug}
                className='wrap-anywhere font-semibold hover:text-primary'
              >
                {line.name}
              </Link>
              <p className='wrap-anywhere text-xs'>
                {[line.karat?.toUpperCase(), line.weight_grams ? `${line.weight_grams} g` : null, line.color, line.size]
                  .filter(Boolean)
                  .concat('Quantity ' + line.quantity)
                  .join(' · ')}
              </p>
              {line.quantity > 1 && (
                <p className='text-xs text-gray-700'>{formatServerMoney(line.unit_price)} per piece</p>
              )}
              <p className='wrap-anywhere font-medium'>
                {formatServerMoney(line.line_total)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <dl className='flex flex-col gap-4 text-sm'>
        <div className='flex flex-wrap justify-between gap-2'>
          <dt className='font-medium'>Subtotal</dt>
          <dd className='wrap-anywhere font-semibold'>
            {pricing ? formatServerMoney(pricing.subtotal) : isLoading ? 'Calculating…' : 'Not calculated yet'}
          </dd>
        </div>
        <div className='flex flex-wrap justify-between gap-2'>
          <dt className='font-medium'>Delivery</dt>
          <dd className='wrap-anywhere font-medium'>
            {pricing?.delivery != null
              ? formatServerMoney(pricing.delivery)
              : 'Calculated after shipping details'}
          </dd>
        </div>
        {pricing?.total != null && (
          <div className='flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-5 font-medium'>
            <dt>Total</dt>
            <dd aria-live='polite' className='wrap-anywhere font-bold'>
              {formatServerMoney(pricing.total)}
            </dd>
          </div>
        )}
      </dl>
      <p className='text-xs leading-5 font-medium'>
        Review your total before payment. Delivery charges appear once your address is complete.
      </p>
      {context === 'cart' &&
        (pricing && onAcceptPrices ? (
          <div className='flex flex-col gap-3'>
            <p role='status' className='text-sm'>Review the changed prices in your bag before checkout.</p>
            <Button type='button' onClick={onAcceptPrices} className='h-12 rounded-none'>
              Accept updated prices
            </Button>
          </div>
        ) : pricing && !isLoading ? (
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
      <Link
        href='/contact'
        className='text-sm underline underline-offset-4 hover:text-primary'
      >
        Need help? Contact us
      </Link>
    </aside>
  )
}
