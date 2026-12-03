'use client'

import Script from 'next/script'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { useApiRequest } from '@/hooks/use-api-request'
import { openBachsCheckout } from '@/lib/commerce/bachs'
import { ownedOrderHref, paymentDestination } from '@/lib/commerce/recovery'
import type { BachsEvent, BachsPaymentSession } from '@/types/bachs'
import type { CheckoutOrder } from '@/types/commerce'

export function BachsPaymentModal({
  session,
  onClosed,
}: {
  session: BachsPaymentSession
  onClosed: () => void
}) {
  const router = useRouter()
  const { execute } = useApiRequest<CheckoutOrder>()
  const [feedback, setFeedback] = useState<string>()
  const [checking, setChecking] = useState(false)
  const opened = useRef(false)
  const completed = useRef(false)
  const active = useRef(true)

  useEffect(() => {
    active.current = true
    const timeout = window.setTimeout(() => {
      if (!opened.current)
        setFeedback('The payment form is taking too long to load. Use the secure hosted checkout below.')
    }, 15000)
    return () => {
      active.current = false
      window.clearTimeout(timeout)
      queueMicrotask(() => {
        if (!active.current) window.Bachs?.Checkout.close()
      })
    }
  }, [])

  async function handleVerifyCompletion() {
    if (completed.current) return
    completed.current = true
    setChecking(true)
    try {
      await execute(
        'post',
        `/orders/${encodeURIComponent(session.orderId)}/payment-verification?checkout_type=${session.checkoutType}`,
      )
    } catch {
      // The status page retries authoritative reads; browser completion never marks paid.
    }
    if (active.current) router.push(ownedOrderHref('/payment-status', session.orderId, session.checkoutType))
  }

  function handleBachsEvent(event: BachsEvent) {
    if (!active.current || !event || typeof event.type !== 'string') return
    if (event.type === 'checkout.completed') {
      void handleVerifyCompletion()
    } else if (event.type === 'checkout.closed' && !completed.current) {
      onClosed()
    } else if (['checkout.failed', 'checkout.expired', 'checkout.error'].includes(event.type)) {
      setFeedback(
        'Payment has not been confirmed. Close this form and check the existing payment before trying again.',
      )
    }
  }

  async function handleOpenModal() {
    if (opened.current || !active.current) return
    opened.current = true
    try {
      await openBachsCheckout(window.Bachs!, session.checkoutUrl, handleBachsEvent)
    } catch {
      if (active.current)
        setFeedback('The payment form could not open. Use the secure hosted checkout below.')
    }
  }

  return (
    <div className='flex flex-col gap-3' role='status'>
      <Script
        src='https://checkout.bachs.io/bachs.js'
        strategy='afterInteractive'
        onReady={() => {
          void handleOpenModal()
        }}
        onError={() => setFeedback('The payment form could not load. Use the secure hosted checkout below.')}
      />
      <p className='text-sm'>
        {checking ? 'Confirming your payment…' : 'Opening secure Bachs checkout…'}
      </p>
      <ApiFeedback error message={feedback} />
      {feedback && (
        <a className='text-sm underline' href={paymentDestination(session.checkoutUrl).href}>
          Open secure Bachs payment page
        </a>
      )}
      <button
        type='button'
        disabled={checking}
        onClick={onClosed}
        className='w-fit text-sm underline disabled:opacity-50'
      >
        Return to checkout
      </button>
    </div>
  )
}
