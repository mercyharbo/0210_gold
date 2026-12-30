'use client'

import Link from '@/components/storefront/navigation-link'
import { ShoppingBag } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useApiRequest } from '@/hooks/use-api-request'
import { priceChanged, quoteMatches, rowMessage } from '@/lib/commerce/cart-review'
import { cartLines, matchingLine } from '@/lib/commerce/cart'
import { trackEcommerce } from '@/lib/analytics/events'
import { pricedAnalyticsItem } from '@/lib/analytics/items'
import { useCart } from '@/stores/hooks/use-cart'
import type { CartQuote, CartQuoteBody } from '@/types/commerce'
import { CartProductRow } from './cart-product-row'
import { OrderSummary } from './order-summary'
import { CartLoading } from './cart-loading'

export function CartContent() {
  const { items, totalItems, isHydrated, invalidItems, reviewBagPrices } = useCart()
  const { execute, response, error, loading } = useApiRequest<CartQuote, CartQuoteBody>()
  const [requestedKey, setRequestedKey] = useState('')
  const attempted = useRef('')
  const pricingInput = useMemo<{ body?: CartQuoteBody; error?: string }>(() => {
    try {
      return { body: { items: cartLines(items) } }
    } catch (failure) {
      return { error: failure instanceof Error ? failure.message : 'Re-select your bag items.' }
    }
  }, [items])
  const inputKey = JSON.stringify(pricingInput.body ?? null)
  const current = requestedKey === inputKey && !loading
  const currentError = current ? error : undefined
  const pending = Boolean(pricingInput.body?.items.length && !current)
  const quote = current && !error ? response?.data : undefined
  const pricing = quoteMatches(items, quote) ? quote : undefined
  const changed = pricing && items.some(item =>
    priceChanged(item, pricing.items.find(line => matchingLine(item, line))),
  )
  const mismatch = current && !error && !pricing && items.length > 0
  const message = pricingInput.error || currentError?.message ||
    (mismatch ? 'We could not confirm every selection. Refresh your bag or review the items.' : undefined)

  const handleRefreshCartQuote = useCallback(async () => {
    if (!pricingInput.body?.items.length || loading || !isHydrated) return
    attempted.current = inputKey
    setRequestedKey(inputKey)
    try {
      await execute('post', '/cart/quote', pricingInput.body)
    } catch {
      // The shared request owns the readable server error; bag controls stay usable.
    }
  }, [pricingInput.body, loading, isHydrated, inputKey, execute])

  useEffect(() => {
    if (attempted.current !== inputKey) void handleRefreshCartQuote()
  }, [inputKey, handleRefreshCartQuote])

  useEffect(() => {
    if (!pricing) return
    if (items.some(item => !item.reviewedUnitPrice)) reviewBagPrices(pricing.items, false)
    trackEcommerce(
      'view_cart',
      pricing.items.map(pricedAnalyticsItem),
      undefined,
      'view_cart:' + inputKey,
      pricing.subtotal,
    )
  }, [pricing, inputKey, items, reviewBagPrices])

  useEffect(() => {
    if (!items.length || !isHydrated) return
    function refresh() {
      if (document.visibilityState === 'visible') void handleRefreshCartQuote()
    }
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 300_000)
    return () => {
      window.removeEventListener('focus', refresh)
      window.clearInterval(timer)
    }
  }, [items.length, isHydrated, handleRefreshCartQuote])

  if (!isHydrated) return <CartLoading />

  return (
    <section className='mx-auto flex w-full max-w-screen-2xl flex-col gap-10 px-6 py-10 md:gap-14 lg:px-12'>
      <div className='flex flex-wrap items-end justify-between gap-5'>
        <div className='flex flex-col gap-3'>
          <h1 className='text-2xl font-semibold leading-snug md:text-4xl'>Your bag</h1>
          <p className='text-sm'>{totalItems} {totalItems === 1 ? 'piece' : 'pieces'} in your bag</p>
        </div>
        <Link href='/shop' className='text-sm font-medium underline underline-offset-4 hover:text-primary'>
          Continue shopping
        </Link>
      </div>

      {invalidItems > 0 && (
        <ApiFeedback
          error
          message='Some saved bag entries could not be restored. Re-select those pieces from the shop.'
        />
      )}

      <ApiFeedback
        error
        message={message}
        onRetry={pricingInput.error ? undefined : () => void handleRefreshCartQuote()}
        isRetrying={loading}
      />

      {items.length ? (
        <div className='grid min-w-0 gap-10 lg:grid-cols-3 lg:items-start lg:gap-12'>
          <div className='min-w-0 lg:col-span-2'>
            <div
              aria-hidden='true'
              className='hidden grid-cols-4 gap-4 border-b border-gray-300 pb-4 text-sm md:grid'
            >
              <span className='col-span-2'>Product</span>
              <span>Quantity</span>
              <span>Total</span>
            </div>
            <ul aria-label='Products in your bag' className='divide-y divide-gray-300'>
              {items.map((item, index) => (
                <CartProductRow
                  key={JSON.stringify([
                    item.product.id,
                    item.selectedVariantId,
                    item.selectedKarat,
                    item.selectedGoldOptionId,
                    item.selectedRangeWeight,
                    item.selectedSize,
                    item.selectedColor,
                  ])}
                  item={item}
                  pricing={pricing?.items.find((line) => matchingLine(item, line))}
                  pending={pending}
                  fieldError={rowMessage(currentError?.fieldErrors, index)}
                />
              ))}
            </ul>
          </div>
          <OrderSummary
            context='cart'
            pricing={pricing}
            isLoading={pending}
            onAcceptPrices={pricing && changed ? () => reviewBagPrices(pricing.items, true) : undefined}
          >
            {pricing && (
              <Button
                type='button'
                variant='outline'
                onClick={() => void handleRefreshCartQuote()}
                className='h-11 rounded-none'
              >
                Refresh prices and availability
              </Button>
            )}
          </OrderSummary>
        </div>
      ) : (
        <div className='flex flex-col items-center gap-6 py-16 text-center'>
          <ShoppingBag className='size-10 text-gray-500' />
          <h2 className='text-xl font-medium'>Your bag is empty</h2>
          <p className='text-sm'>Explore our jewellery and find your next piece.</p>
          <Button asChild className='h-12 rounded-none bg-secondary text-secondary-foreground'>
            <Link href='/shop'>Explore the shop</Link>
          </Button>
        </div>
      )}
    </section>
  )
}
