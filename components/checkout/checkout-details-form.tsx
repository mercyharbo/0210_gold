'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'

import Link from '@/components/storefront/navigation-link'
import { CheckoutReview } from './checkout-review'
import { validCheckoutQuote, changedSelections } from '@/lib/commerce/checkout-review'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { checkoutFieldNames, checkoutDraft } from '@/lib/commerce/checkout'
import { checkoutDetailsHash, reviewedQuote } from '@/lib/commerce/checkout-state'
import { checkoutDetailsSchema, type CheckoutDetails } from '@/lib/validations/checkout-details'
import { trackEcommerce } from '@/lib/analytics/events'
import { cartAnalyticsItem, pricedAnalyticsItem } from '@/lib/analytics/items'
import { useCart } from '@/stores/hooks/use-cart'
import type { CheckoutQuote, CheckoutQuoteBody, CheckoutType, GuestCheckoutSession } from '@/types/commerce'
import { CheckoutPayment } from './checkout-payment'
import { CheckoutSummary } from './checkout-summary'
import { CheckoutShippingForm } from './checkout-shipping-form'
import { CheckoutPaymentSelector } from './checkout-payment-selector'

export function CheckoutDetailsForm({ checkoutType }: { checkoutType: CheckoutType }) {
  const { items, isHydrated } = useCart()
  const form = useFormContext<CheckoutDetails>()
  const values = useWatch({ control: form.control })
  const valuesKey = JSON.stringify(values)
  const parsed = useMemo(() => checkoutDetailsSchema.safeParse(JSON.parse(valuesKey)), [valuesKey])
  const [quotedInput, setQuotedInput] = useState('')
  const [fingerprint, setFingerprint] = useState({ key: '', hash: '' })
  const [expiredId, setExpiredId] = useState('')
  const [revision, setRevision] = useState(0)
  const [requestedInput, setRequestedInput] = useState('')
  const [reviewError, setReviewError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const { execute: executeQuote, response, loading } = useApiRequest<CheckoutQuote, CheckoutQuoteBody>()
  const { execute: executeGuest, loading: guestLoading } = useApiRequest<GuestCheckoutSession>()
  const attempted = useRef('')
  const currentInput = useRef('')
  const draft = useMemo(
    () => checkoutDraft(items, parsed.success ? parsed.data : undefined, checkoutType),
    [items, parsed, checkoutType],
  )
  const inputKey = JSON.stringify(draft.body) || ''
  const quoted = quotedInput && quotedInput === inputKey ? response?.data : undefined
  const quote = reviewedQuote(quoted, quotedInput, inputKey, expiredId)
  const busy = loading || guestLoading
  const error = draft.error || (!busy && requestedInput === inputKey
    ? reviewError : undefined)
  const needsReview = changedSelections(items, quote).length > 0

  useEffect(() => {
    currentInput.current = inputKey
    if (!inputKey) attempted.current = ''
  }, [inputKey])

  const handleRefreshQuote = useCallback(async () => {
    if (!draft.body || busy) return
    const key = inputKey
    attempted.current = key + ':' + revision
    setRequestedInput(key)
    setQuotedInput('')
    setReviewError(undefined)
    form.clearErrors()
    try {
      const hash = await checkoutDetailsHash(key)
      if (currentInput.current !== key) return
      setFingerprint({ key, hash })
      if (checkoutType === 'guest') await executeGuest('post', '/checkout/guest-session')
      if (currentInput.current !== key) return
      const response = await executeQuote('post', '/checkout/quote', draft.body)
      if (currentInput.current !== key) return
      if (!validCheckoutQuote(response.data, draft.body, items)) {
        setReviewError('We could not confirm the current items, delivery details and total. Please try again.')
        return
      }
      setQuotedInput(key)
      trackEcommerce(
        'add_shipping_info',
        response.data.items.map(pricedAnalyticsItem),
        undefined,
        'shipping:' + response.data.id,
        response.data.total,
        { checkout_type: checkoutType },
      )
    } catch (failure) {
      if (currentInput.current !== key) return
      if (failure instanceof ApiError) {
        setReviewError(failure.message)
        let focus = true
        for (const [path, messages] of Object.entries(failure.fieldErrors || {})) {
          const name = checkoutFieldNames[path]
          if (!name) continue
          form.setError(name, { message: messages.join(' ') }, { shouldFocus: focus })
          focus = false
        }
      } else {
        setReviewError('Unable to prepare checkout. Please try again.')
      }
    }
  }, [draft.body, inputKey, busy, revision, checkoutType, executeGuest, executeQuote, form, items])

  useEffect(() => {
    if (!isHydrated || !draft.body || busy || attempted.current === inputKey + ':' + revision) return
    const timeout = window.setTimeout(() => {
      void handleRefreshQuote()
    }, 500)
    return () => window.clearTimeout(timeout)
  }, [isHydrated, draft.body, busy, inputKey, revision, handleRefreshQuote])

  useEffect(() => {
    if (!quoted) return
    const timeout = window.setTimeout(
      () => {
        setExpiredId(quoted.id)
        setRevision((value) => value + 1)
      },
      Math.max(0, Date.parse(quoted.expires_at) - Date.now()),
    )
    return () => window.clearTimeout(timeout)
  }, [quoted])

  useEffect(() => {
    if (isHydrated && items.length)
      trackEcommerce(
        'begin_checkout',
        items.map((item) => cartAnalyticsItem(item)),
        undefined,
        'checkout:' + draft.cartSignature + ':' + checkoutType,
        undefined,
        { checkout_type: checkoutType },
      )
  }, [isHydrated, items, draft.cartSignature, checkoutType])

  function handleQuoteRejected(message: string) {
    setExpiredId(quoted?.id || '')
    setNotice(message)
    setRevision((value) => value + 1)
  }

  if (!items.length)
    return (
      <p>
        Your bag is empty.{' '}
        <Link href='/shop' className='underline'>
          Explore the shop
        </Link>
        .
      </p>
    )

  return (
    <CheckoutPayment
      quote={quote}
      cartSignature={draft.cartSignature}
      detailsHash={fingerprint.key === inputKey ? fingerprint.hash : ''}
      disabled={busy || !quote || needsReview || Boolean(error)}
      onValidate={() => form.trigger(undefined, { shouldFocus: true })}
      onQuoteRejected={handleQuoteRejected}
    >
      {(paymentControls, paymentBusy, acceptedOrder) => (
        <div className='grid min-w-0 gap-10 lg:grid-cols-3 lg:items-start lg:gap-12'>
          <fieldset disabled={paymentBusy} className='flex min-w-0 flex-col gap-10 lg:col-span-2'>
            <legend className='sr-only'>Delivery and payment details</legend>
            <CheckoutShippingForm signedIn={checkoutType === 'signed_in'} disabled={paymentBusy} />
            <CheckoutPaymentSelector />
          </fieldset>
          <CheckoutSummary
            key={draft.cartSignature}
            quote={acceptedOrder || quote}
            isReviewing={busy && !acceptedOrder}
          >
            {!draft.body && (
              <p className='text-sm'>
                Complete the required delivery details to calculate your total and proceed to payment.
              </p>
            )}
            {draft.body && !quote && !busy && !acceptedOrder && !error && (
              <p role='status' className='text-sm'>
                Preparing your current total…
              </p>
            )}
            <CheckoutReview
              quote={acceptedOrder || quote}
              accepted={Boolean(acceptedOrder)}
              busy={busy || paymentBusy}
              error={!acceptedOrder ? error : undefined}
              notice={notice}
              onRetry={() => setRevision(value => value + 1)}
            />
            {paymentControls}
          </CheckoutSummary>
        </div>
      )}
    </CheckoutPayment>
  )
}
