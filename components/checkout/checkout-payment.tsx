'use client'

import { useRef, useState } from 'react'
import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useApiRequest } from '@/hooks/use-api-request'
import { useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { ApiError } from '@/lib/api/client'
import { formatServerMoney } from '@/lib/commerce/money'
import {
  clearRejectedQuote,
  createCheckoutRecovery,
  paymentDestination,
  ownedOrderHref,
  readCheckoutRecovery,
  saveCheckoutRecovery,
  type CheckoutRecovery,
} from '@/lib/commerce/recovery'
import { trackEcommerce } from '@/lib/analytics/events'
import { pricedAnalyticsItem } from '@/lib/analytics/items'
import type { CheckoutOrder, CheckoutQuote, CreateOrderBody, PaymentAttempt } from '@/types/commerce'

export function CheckoutPayment({
  quote,
  cartSignature,
  existingOrder,
  disabled = false,
}: {
  quote?: CheckoutQuote
  cartSignature: string
  existingOrder?: CheckoutOrder
  disabled?: boolean
}) {
  const [recovery, setRecovery] = useState(readCheckoutRecovery)
  const [feedback, setFeedback] = useState<string>()
  const [rejectedQuote, setRejectedQuote] = useState('')
  const pending = useRef(false)
  const orderRequest = useApiRequest<CheckoutOrder, CreateOrderBody>()
  const paymentRequest = useApiRequest<PaymentAttempt>()
  const recoveredRead = useCheckoutOrder(recovery?.orderId || null, recovery?.checkoutType || 'guest')
  const knownOrder = existingOrder || recoveredRead.data?.data
  const busy = orderRequest.loading || paymentRequest.loading
  const source = knownOrder || (quote?.id !== rejectedQuote ? quote : undefined)

  async function handleStartPayment() {
    if (pending.current || disabled || (!source && !recovery)) return
    if (knownOrder && knownOrder.status !== 'awaiting_payment') return
    pending.current = true
    setFeedback(undefined)
    try {
      let record: CheckoutRecovery =
        existingOrder && recovery?.orderId !== existingOrder.id
          ? createCheckoutRecovery(existingOrder, cartSignature)
          : recovery || createCheckoutRecovery(quote!, cartSignature)
      // Persist identifiers and keys before any request that may create durable state.
      saveCheckoutRecovery(record)
      setRecovery(record)
      let order = knownOrder
      if (!record.orderId) {
        const response = await orderRequest.execute(
          'post',
          '/orders',
          {
            quote_id: record.quoteId!,
            checkout_type: record.checkoutType,
          },
          { headers: { 'Idempotency-Key': record.orderKey } },
        )
        if (!response.data) throw new Error('Order creation could not be confirmed. Resume this attempt.')
        order = response.data
        record = { ...record, orderId: order.id }
        saveCheckoutRecovery(record)
        setRecovery(record)
      }
      const latest = knownOrder?.payment_attempts.at(-1)
      if (latest?.status === 'pending' && latest.checkout_url) {
        const destination = paymentDestination(latest.checkout_url)
        if (order)
          trackEcommerce(
            'add_payment_info',
            order.items.map(pricedAnalyticsItem),
            undefined,
            'payment:' + latest.id,
            order.total,
            { checkout_type: record.checkoutType },
          )
        window.location.assign(destination.href)
        return
      }
      if (
        latest &&
        ['failed', 'expired'].includes(latest.status) &&
        record.lastTerminalAttempt !== latest.id
      ) {
        record = { ...record, paymentKey: crypto.randomUUID(), lastTerminalAttempt: latest.id }
        saveCheckoutRecovery(record)
        setRecovery(record)
      }
      const response = await paymentRequest.execute(
        'post',
        `/orders/${encodeURIComponent(record.orderId!)}/payment-attempts?checkout_type=${record.checkoutType}`,
        undefined,
        { headers: { 'Idempotency-Key': record.paymentKey } },
      )
      const attempt = response.data
      if (!attempt?.checkout_url || attempt.status !== 'pending') {
        setFeedback(response.message || 'Check the existing payment status before trying again.')
        return
      }
      const destination = paymentDestination(attempt.checkout_url)
      if (order || quote)
        trackEcommerce(
          'add_payment_info',
          (order || quote)!.items.map(pricedAnalyticsItem),
          undefined,
          'payment:' + attempt.id,
          (order || quote)!.total,
          { checkout_type: record.checkoutType },
        )
      window.location.assign(destination.href)
    } catch (failure) {
      if (failure instanceof Error) setFeedback(failure.message)
      const saved = readCheckoutRecovery()
      if (
        failure instanceof ApiError &&
        ['QUOTE_EXPIRED', 'QUOTE_CHANGED', 'QUOTE_NOT_FOUND'].includes(failure.code) &&
        saved?.quoteId &&
        !saved.orderId
      ) {
        clearRejectedQuote(saved.quoteId)
        setRejectedQuote(saved.quoteId)
        setRecovery(null)
      }
    } finally {
      pending.current = false
    }
  }

  if (!source && !recovery && !feedback) return null

  return (
    <div className='flex flex-col gap-3'>
      <p className='text-xs text-gray-600'>
        Bachs sandbox checkout only. This is not live payment activation.
      </p>
      {recovery && (
        <p className='text-sm'>
          Resume the existing checkout with its original details and request keys. Later changes to your bag
          or address are not included.
        </p>
      )}
      <Button
        type='button'
        disabled={
          busy ||
          disabled ||
          (!source && !recovery) ||
          Boolean(knownOrder && knownOrder.status !== 'awaiting_payment')
        }
        onClick={() => {
          void handleStartPayment()
        }}
        className='h-12 rounded-none bg-secondary text-secondary-foreground hover:bg-primary'
      >
        {busy
          ? 'Preparing payment…'
          : recovery || existingOrder
            ? 'Resume sandbox payment'
            : `Pay ${formatServerMoney(quote?.total)} in sandbox`}
      </Button>
      <ApiFeedback
        error
        message={
          feedback ||
          orderRequest.error?.message ||
          paymentRequest.error?.message ||
          recoveredRead.error?.message
        }
      />
      {recovery?.orderId && (
        <Link
          className='text-sm underline underline-offset-4'
          href={ownedOrderHref('/payment-status', recovery.orderId, recovery.checkoutType)}
        >
          View existing payment status
        </Link>
      )}
    </div>
  )
}
