'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from '@/components/storefront/navigation-link'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { accountOrderSchema } from '@/lib/validations/account-order'
import { confirmationOrder, matchesPayment, mergeVerification } from '@/lib/commerce/payment-status'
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
  const [coolingDown, setCoolingDown] = useState(false)
  const pending = useRef(false)
  const automaticallyChecked = useRef(false)
  const { data, error, isLoading, isValidating, mutate } = useCheckoutOrder(orderId, checkoutType, polling)
  const { execute, response, error: writeError, loading, clearError } = useApiRequest<CheckoutOrder>()
  const { toast } = useToast()
  const accessError = [error, writeError].find(failure => failure && [401, 403, 404].includes(failure.status))
  const read = data?.data
  const mismatch = Boolean(data && !matchesPayment(read, orderId, checkoutType))
  const verified = accountOrderSchema.safeParse(response?.data)
  const checked = verified.success && matchesPayment(verified.data, orderId, checkoutType)
    ? verified.data : undefined
  const order = accessError || mismatch || !orderId ? undefined : confirmationOrder(read, checked)
  const invalidResult = response && !checked ? 'We couldn’t confirm the result for this order. Please check again.' : undefined
  const knownSession = Boolean(order?.payment_attempts.at(-1)?.checkout_id)

  useEffect(() => {
    const timeout = window.setTimeout(() => setPolling(false), 60000)
    return () => window.clearTimeout(timeout)
  }, [])

  useEffect(() => {
    if (!coolingDown) return
    const timeout = window.setTimeout(() => setCoolingDown(false), 10000)
    return () => window.clearTimeout(timeout)
  }, [coolingDown])

  const handleVerifyPayment = useCallback(
    async (automatic = false) => {
      if (!orderId || !order || pending.current || coolingDown) return
      pending.current = true
      try {
        if (!knownSession) {
          await mutate()
          return
        }
        const result = await execute(
          'post',
          `/orders/${encodeURIComponent(orderId)}/payment-verification?checkout_type=${checkoutType}`,
        )
        const parsed = accountOrderSchema.safeParse(result.data)
        if (!parsed.success || !matchesPayment(parsed.data, orderId, checkoutType)) return
        const verifiedOrder = parsed.data
        try {
          await mutate(cached => ({
            ...result,
            data: mergeVerification(cached?.data, verifiedOrder, order),
          }), false)
          if (!automatic && result.message) toast(result.message, 'success')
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
        if (knownSession) setCoolingDown(true)
        pending.current = false
      }
    },
    [orderId, checkoutType, execute, mutate, toast, knownSession, order, coolingDown],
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
          {order.status !== 'paid' && (
            <ApiFeedback error message={error?.message || writeError?.message || invalidResult} />
          )}
          <PaymentStatusActions
            order={order}
            polling={polling}
            checking={loading || isValidating}
            coolingDown={coolingDown}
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
            message={accessError?.message || error?.message || (mismatch ? 'This result does not match the requested order.' : undefined)}
            onRetry={() => {
              void mutate().then(fresh => {
                if (matchesPayment(fresh?.data, orderId, checkoutType)) clearError()
              }).catch(() => { /* SWR exposes the current read error. */ })
            }}
            isRetrying={isValidating}
          />
          <p className='text-sm leading-6'>
            {!orderId
              ? 'Open the original payment link for your order. This link is incomplete or invalid.'
              : checkoutType === 'guest'
                ? 'Open this link in the browser you used for guest checkout. Guest access depends on the original browser cookies.'
                : 'Use the account you placed the order with, then reopen this link.'}
          </p>
          {orderId && checkoutType === 'signed_in' && accessError?.status === 401 && (
            <Link href='/login' className='text-sm underline underline-offset-4'>Sign in</Link>
          )}
          <p className='text-sm'>If you were debited, please don’t pay again. Share your order reference with support.</p>
          <Link href='/contact' className='text-sm underline'>
            Contact payment support
          </Link>
        </div>
      )}
    </section>
  )
}
