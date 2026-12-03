'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from '@/components/storefront/navigation-link'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { confirmationOrder } from '@/lib/commerce/payment-status'
import { useToast } from '@/stores/hooks/use-toast'
import type { CheckoutOrder, CheckoutType } from '@/types/commerce'
import { PaymentStatusDetails } from './payment-status-details'
import { PaymentStatusActions } from './payment-status-actions'
import { PaymentStatusLoading } from './payment-status-loading'
import { VerifiedOrderEffects } from './verified-order-effects'

export function PaymentStatus({
  orderId,
  checkoutType,
}: {
  orderId: string | null
  checkoutType: CheckoutType
}) {
  const [polling, setPolling] = useState(true)
  const pending = useRef(false)
  const automaticallyChecked = useRef(false)
  const { data, error, isLoading, isValidating, mutate } = useCheckoutOrder(orderId, checkoutType, polling)
  const { execute, response, error: writeError, loading } = useApiRequest<CheckoutOrder>()
  const { toast } = useToast()
  const order = confirmationOrder(data?.data, response?.data)
  const knownSession = Boolean(order?.payment_attempts.at(-1)?.checkout_id)

  useEffect(() => {
    const timeout = window.setTimeout(() => setPolling(false), 60000)
    return () => window.clearTimeout(timeout)
  }, [])

  const handleVerifyPayment = useCallback(
    async (automatic = false) => {
      if (!orderId || pending.current) return
      pending.current = true
      try {
        const result = await execute(
          'post',
          `/orders/${encodeURIComponent(orderId)}/payment-verification?checkout_type=${checkoutType}`,
        )
        try {
          await mutate((cached) => ({ ...result, data: confirmationOrder(cached?.data, result.data) }), false)
        } catch {
          if (!automatic)
            toast(
              'Your payment was checked, but these details could not refresh. Please check again.',
              'warning',
            )
        }
      } catch {
        // Preserve the service message without suggesting a second payment.
      } finally {
        pending.current = false
      }
    },
    [orderId, checkoutType, execute, mutate, toast],
  )

  useEffect(() => {
    if (!polling || order?.status !== 'awaiting_payment' || !knownSession || automaticallyChecked.current)
      return
    const timeout = window.setTimeout(() => {
      automaticallyChecked.current = true
      void handleVerifyPayment(true)
    }, 12000)
    return () => window.clearTimeout(timeout)
  }, [polling, order?.status, knownSession, handleVerifyPayment])

  if (isLoading && !order) return <PaymentStatusLoading />

  return (
    <section className='mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 py-12 md:py-16'>
      <h1 className='text-3xl font-semibold'>Payment status</h1>
      {order ? (
        <article
          aria-labelledby='payment-result-heading'
          className='flex min-w-0 flex-col gap-6 border border-border p-6 sm:p-8'
        >
          <VerifiedOrderEffects order={order} />
          <PaymentStatusDetails order={order} polling={polling} />
          {order.status !== 'paid' && <ApiFeedback message={error?.message || writeError?.message} />}
          <PaymentStatusActions
            order={order}
            polling={polling}
            checking={loading || isValidating}
            onCheck={() => {
              void handleVerifyPayment()
            }}
          />
          <p className='text-xs'>Sandbox payment · Testing only</p>
        </article>
      ) : (
        <div className='flex flex-col items-start gap-5'>
          <ApiFeedback
            error
            message={error?.message}
            onRetry={() => {
              void mutate()
            }}
            isRetrying={isValidating}
          />
          {!error && <p className='text-sm'>Open the payment link for your order to check its status.</p>}
          <Link href='/contact' className='text-sm underline'>
            Contact payment support
          </Link>
        </div>
      )}
    </section>
  )
}
