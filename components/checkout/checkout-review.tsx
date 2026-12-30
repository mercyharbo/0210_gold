import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { changedSelections } from '@/lib/commerce/checkout-review'
import { formatServerMoney } from '@/lib/commerce/money'
import { useCart } from '@/stores/hooks/use-cart'
import type { CheckoutQuote } from '@/types/commerce'

export function CheckoutReview({
  quote, accepted, busy, error, notice, onRetry,
}: {
  quote?: CheckoutQuote
  accepted: boolean
  busy: boolean
  error?: string
  notice?: string
  onRetry: () => void
}) {
  const { items, reviewBagPrices } = useCart()
  const changes = accepted ? [] : changedSelections(items, quote)
  const shipping = quote?.shipping

  return (
    <>
      {notice && <p role='status' className='text-sm'>{notice}</p>}
      {error && (
        <div className='flex flex-col gap-2'>
          <ApiFeedback error message={error} onRetry={onRetry} isRetrying={busy} />
          <Link href='/cart' className='text-sm underline underline-offset-4'>Review your bag</Link>
        </div>
      )}
      {quote && shipping && (
        <div className='flex min-w-0 flex-col gap-4 text-sm'>
          <div className='flex flex-col gap-1 wrap-anywhere'>
            <h3 className='font-medium'>Deliver to</h3>
            <p>{shipping.name} · {shipping.phone}</p>
            <p>
              {[shipping.address, shipping.locality, shipping.local_area, shipping.state, shipping.country]
                .filter(Boolean).join(', ')}
            </p>
          </div>
          {quote.items.some(line => line.availability_mode === 'supplier') && (
            <p>Some pieces require confirmation after payment. We’ll contact you if a piece is unavailable.</p>
          )}
          {changes.length > 0 && (
            <div className='flex flex-col gap-3 border-t border-gray-200 pt-4'>
              <div role='status' className='flex flex-col gap-2'>
                <h3 className='font-medium'>Review updated prices</h3>
                {changes.map(({ item, line }) => (
                  <p key={JSON.stringify([line.product_id, line.variant_id, line.gold_option_id, line.weight_grams, line.color, line.size])}>
                    {[line.name, line.karat?.toUpperCase(), line.weight_grams && line.weight_grams + ' g', line.color, line.size]
                      .filter(Boolean).join(' · ')} changed from {formatServerMoney(item.reviewedUnitPrice)} to {formatServerMoney(line.unit_price)} per piece.
                  </p>
                ))}
              </div>
              <Button
                type='button'
                variant='outline'
                className='h-11 rounded-none'
                disabled={busy}
                onClick={() => reviewBagPrices(quote.items, true)}
              >
                Accept updated prices
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
