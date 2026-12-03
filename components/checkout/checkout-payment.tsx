'use client'

import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useSWRConfig } from 'swr'

import { useApiRequest } from '@/hooks/use-api-request'
import { checkoutOrderKey, useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { ApiError } from '@/lib/api/client'
import {
  createCheckoutRecovery,
  clearRejectedQuote,
  readCheckoutRecovery,
  saveCheckoutRecovery,
  paymentDestination,
} from '@/lib/commerce/recovery'
import { latestPayment, recoveryConflict } from '@/lib/commerce/checkout-state'
import { trackEcommerce } from '@/lib/analytics/events'
import { pricedAnalyticsItem } from '@/lib/analytics/items'
import type { BachsPaymentSession } from '@/types/bachs'
import type { CheckoutOrder, CheckoutQuote, CreateOrderBody, PaymentAttempt } from '@/types/commerce'
import { BachsPaymentModal } from './bachs-payment-modal'
import { CheckoutPaymentControls } from './checkout-payment-controls'

export function CheckoutPayment({
  quote,
  cartSignature,
  detailsHash = '',
  existingOrder,
  disabled = false,
  onValidate,
  onQuoteRejected,
  children,
}: {
  quote?: CheckoutQuote
  cartSignature: string
  detailsHash?: string
  existingOrder?: CheckoutOrder
  disabled?: boolean
  onValidate?: () => Promise<boolean>
  onQuoteRejected?: (message: string) => void
  children?: (controls: ReactNode, busy: boolean, order?: CheckoutOrder) => ReactNode
}) {
  const [recovery, setRecovery] = useState(readCheckoutRecovery)
  const [feedback, setFeedback] = useState<string>()
  const [preparing, setPreparing] = useState(false)
  const [modal, setModal] = useState<BachsPaymentSession>()
  const pending = useRef(false)
  const orderRequest = useApiRequest<CheckoutOrder, CreateOrderBody>()
  const paymentRequest = useApiRequest<PaymentAttempt>()
  const recoveredRead = useCheckoutOrder(recovery?.orderId || null, recovery?.checkoutType || 'guest')
  const { mutate } = useSWRConfig()
  const order = existingOrder || (!recoveredRead.error ? recoveredRead.data?.data : undefined)
  const conflict = !existingOrder && recoveryConflict(recovery, cartSignature, detailsHash)
  const recoverOnly = Boolean(recovery && !recovery.orderId && (conflict || !quote))
  const blocked = Boolean(
    (!existingOrder && recoveredRead.error) ||
    (order && order.status !== 'awaiting_payment') ||
    (conflict && recovery?.orderId),
  )
  const busy = preparing || Boolean(modal)
  const resuming = Boolean(order && recovery?.orderId === order.id && !conflict)

  async function handleStartPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || blocked || (disabled && !recoverOnly && !resuming)) return
    pending.current = true
    setPreparing(true)
    setFeedback(undefined)
    let record = recovery
    try {
      if (!recoverOnly && onValidate && !(await onValidate())) return
      record =
        existingOrder && record?.orderId !== existingOrder.id
          ? createCheckoutRecovery(existingOrder, cartSignature)
          : record || createCheckoutRecovery(quote!, cartSignature)
      if (!record.detailsHash && !record.orderId && !recovery) record = { ...record, detailsHash }
      saveCheckoutRecovery(record)
      setRecovery(record)
      let acceptedOrder = order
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
        if (!response.data)
          throw new Error('Your order could not be confirmed. Please recover this checkout.')
        acceptedOrder = response.data
        record = { ...record, orderId: acceptedOrder.id }
        saveCheckoutRecovery(record)
        setRecovery(record)
        if (recoverOnly) {
          await mutate(checkoutOrderKey(record.orderId!, record.checkoutType), response, false)
          return
        }
      }
      const latest = latestPayment(acceptedOrder)
      if (
        latest &&
        ['failed', 'expired'].includes(latest.status) &&
        record.lastTerminalAttempt !== latest.id
      ) {
        record = { ...record, paymentKey: crypto.randomUUID(), lastTerminalAttempt: latest.id }
        saveCheckoutRecovery(record)
        setRecovery(record)
      }
      let attempt = latest?.status === 'pending' && latest.checkout_url ? latest : undefined
      if (!attempt) {
        const response = await paymentRequest.execute(
          'post',
          `/orders/${encodeURIComponent(record.orderId!)}/payment-attempts?checkout_type=${record.checkoutType}`,
          undefined,
          { headers: { 'Idempotency-Key': record.paymentKey } },
        )
        attempt = response.data || undefined
      }
      if (!attempt?.checkout_url || attempt.status !== 'pending') {
        setFeedback('Check your existing payment before trying again.')
        await mutate(checkoutOrderKey(record.orderId!, record.checkoutType))
        return
      }
      paymentDestination(attempt.checkout_url)
      if (acceptedOrder)
        trackEcommerce(
          'add_payment_info',
          acceptedOrder.items.map(pricedAnalyticsItem),
          undefined,
          'payment:' + attempt.id,
          acceptedOrder.total,
          { checkout_type: record.checkoutType },
        )
      setModal({
        checkoutUrl: attempt.checkout_url,
        orderId: record.orderId!,
        checkoutType: record.checkoutType,
      })
    } catch (failure) {
      const message =
        failure instanceof Error ? failure.message : 'Payment could not be prepared. Please try again.'
      setFeedback(message)
      const saved = readCheckoutRecovery()
      if (
        failure instanceof ApiError &&
        ['QUOTE_EXPIRED', 'QUOTE_CHANGED', 'QUOTE_NOT_FOUND'].includes(failure.code) &&
        saved?.quoteId &&
        !saved.orderId
      ) {
        clearRejectedQuote(saved.quoteId)
        setRecovery(null)
        onQuoteRejected?.(message)
      }
      if (record?.orderId) {
        try {
          await mutate(checkoutOrderKey(record.orderId, record.checkoutType))
        } catch {
          /* Preserve the original server message; retry remains available. */
        }
      }
    } finally {
      pending.current = false
      setPreparing(false)
    }
  }

  const controls = modal ? (
    <BachsPaymentModal session={modal} onClosed={() => setModal(undefined)} />
  ) : (
    <CheckoutPaymentControls
      busy={preparing}
      disabled={blocked || (disabled && !recoverOnly && !resuming) || (!quote && !recovery && !existingOrder)}
      recovery={recovery}
      conflict={conflict}
      recoverOnly={recoverOnly}
      order={order}
      feedback={feedback || (!existingOrder ? recoveredRead.error?.message : undefined)}
      statusPage={Boolean(existingOrder)}
      onCancelled={(message) => {
        setRecovery(null)
        onQuoteRejected?.(message)
      }}
    />
  )

  return (
    <form
      onSubmit={(event) => {
        void handleStartPayment(event)
      }}
      noValidate
    >
      {children ? children(controls, busy, !conflict ? order : undefined) : controls}
    </form>
  )
}
