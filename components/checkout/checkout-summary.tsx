'use client'

import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react'

import { OrderSummary } from '@/components/cart/order-summary'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useApiRequest } from '@/hooks/use-api-request'
import { quoteMatches } from '@/lib/commerce/cart-review'
import { cartLines } from '@/lib/commerce/cart'
import { useCart } from '@/stores/hooks/use-cart'
import type { CartQuote, CartQuoteBody, CheckoutQuote } from '@/types/commerce'

// The parent keys this component by bag IDs/options/quantities, isolating old responses.
export function CheckoutSummary({
  quote,
  isReviewing,
  children,
}: {
  quote?: CheckoutQuote
  isReviewing: boolean
  children: ReactNode
}) {
  const { items, isHydrated } = useCart()
  const { execute, response, loading, error } = useApiRequest<CartQuote, CartQuoteBody>()
  const attempted = useRef(false)
  const pricingInput = useMemo(() => {
    try {
      return { body: { items: cartLines(items) }, error: undefined }
    } catch (failure) {
      return {
        body: undefined,
        error: failure instanceof Error ? failure.message : 'Re-select your bag items.',
      }
    }
  }, [items])

  const handleRefreshBagQuote = useCallback(async () => {
    if (!isHydrated || !pricingInput.body?.items.length || loading) {
      return
    }

    attempted.current = true

    try {
      await execute('post', '/cart/quote', pricingInput.body)
    } catch {
      // The shared request preserves the server message and retry remains explicit.
    }
  }, [isHydrated, pricingInput.body, loading, execute])

  useEffect(() => {
    if (!attempted.current) {
      void handleRefreshBagQuote()
    }
  }, [handleRefreshBagQuote])

  const validBag = quoteMatches(items, response?.data)
  const pricing = quote || (!error && !loading && validBag ? response?.data : undefined)
  const mismatch = response && !validBag ? 'Your bag could not be confirmed. Please try again.' : undefined
  const initialPricing = Boolean(items.length && !response && !error && !pricingInput.error)

  return (
    <OrderSummary context='checkout' pricing={pricing} isLoading={!quote && (isReviewing || loading || initialPricing)}>
      {!quote && (
        <ApiFeedback
          error
          message={pricingInput.error || error?.message || mismatch}
          onRetry={
            pricingInput.error
              ? undefined
              : () => {
                  void handleRefreshBagQuote()
                }
          }
          isRetrying={loading}
        />
      )}
      {children}
    </OrderSummary>
  )
}
