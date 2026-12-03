'use client'

import { useEffect, useState } from 'react'
import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { CheckoutPayment } from '@/components/checkout/checkout-payment'
import { useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { PaymentStatusDetails } from './payment-status-details'
import { ownedOrderHref } from '@/lib/commerce/recovery'
import { useToast } from '@/stores/hooks/use-toast'
import type { CheckoutOrder, CheckoutType } from '@/types/commerce'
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
  const [cancelOpen, setCancelOpen] = useState(false)
  const { data, error, isLoading, isValidating, mutate } = useCheckoutOrder(orderId, checkoutType, polling)
  const { execute, error: writeError, loading } = useApiRequest<CheckoutOrder>()
  const { toast } = useToast()
  const order = data?.data

  useEffect(() => {
    const timeout = window.setTimeout(() => setPolling(false), 60000)
    return () => window.clearTimeout(timeout)
  }, [])

  async function handleVerifyPayment() {
    if (!order || loading) return
    try {
      const response = await execute(
        'post',
        '/orders/' + encodeURIComponent(order.id) + '/payment-verification?checkout_type=' + checkoutType,
      )
      if (response.message) toast(response.message, 'success')
      try {
        await mutate(response, false)
      } catch {
        toast(
          'The server checked this payment, but refreshing the screen failed. Refresh the page.',
          'warning',
        )
      }
    } catch {
      // Shared request feedback preserves the server message.
    }
  }

  async function handleCancelOrder() {
    if (!order || loading) return
    try {
      const response = await execute(
        'post',
        '/orders/' + encodeURIComponent(order.id) + '/cancel?checkout_type=' + checkoutType,
      )
      setCancelOpen(false)
      if (response.message) toast(response.message, 'success')
      try {
        await mutate(response, false)
      } catch {
        toast('Cancellation was processed, but refreshing the screen failed. Refresh the page.', 'warning')
      }
    } catch {
      // Keep confirmation open when cancellation fails.
    }
  }

  if (isLoading && !order) return <PaymentStatusLoading />

  return (
    <section className='mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <h1 className='text-3xl font-semibold'>Payment status</h1>
      <ApiFeedback
        error
        message={error?.message}
        onRetry={() => {
          void mutate()
        }}
        isRetrying={isValidating}
      />
      {order ? (
        <>
          <VerifiedOrderEffects order={order} />
          <div className='grid gap-10 md:grid-cols-3 md:gap-12'>
            <section
              aria-labelledby='payment-result-heading'
              className='flex min-w-0 flex-col gap-6 border-y border-gray-200 py-8 md:col-span-2'
            >
              <PaymentStatusDetails order={order} />
              {order.status === 'awaiting_payment' && (
                <>
                  <p className='text-xs text-gray-600'>
                    {polling
                      ? 'Checking server status periodically for up to one minute.'
                      : 'Automatic checks have stopped. You can check again below.'}
                  </p>
                  <CheckoutPayment existingOrder={order} cartSignature='' disabled={loading} />
                  <Button
                    type='button'
                    disabled={loading}
                    onClick={() => {
                      void handleVerifyPayment()
                    }}
                    className='h-12 rounded-none'
                  >
                    {loading ? 'Checking…' : 'Check payment status'}
                  </Button>
                  <Button
                    type='button'
                    variant='outline'
                    disabled={loading}
                    onClick={() => setCancelOpen(true)}
                  >
                    Cancel unpaid order
                  </Button>
                </>
              )}
              {order.status === 'payment_review' && (
                <Button
                  type='button'
                  variant='outline'
                  disabled={loading}
                  onClick={() => {
                    void handleVerifyPayment()
                  }}
                >
                  Check with Bachs again
                </Button>
              )}
              <ApiFeedback error message={writeError?.message} />
            </section>
            <aside className='flex min-w-0 flex-col gap-5 bg-gray-50 p-6'>
              <h2 className='text-xl font-medium'>Before you try again</h2>
              <p className='text-sm leading-6'>
                If an outcome is unclear, keep your order reference and check this payment before attempting
                another. Never share your PIN, password or verification codes.
              </p>
              {checkoutType === 'guest' && (
                <p className='text-sm'>
                  Guest order access requires the original browser cookie. Contact support if it is lost.
                </p>
              )}
              <Link href='/contact' className='text-sm underline'>
                Get payment support
              </Link>
            </aside>
          </div>
          <Link
            href={ownedOrderHref('/order-success', order.id, order.checkout_type)}
            className='text-sm underline'
          >
            View order details
          </Link>
          <ConfirmDialog
            isOpen={cancelOpen}
            onOpenChange={setCancelOpen}
            title='Cancel this unpaid order?'
            description='The server will check the payment state before releasing the reservation.'
            confirmText='Cancel order'
            isPending={loading}
            onConfirm={() => {
              void handleCancelOrder()
            }}
          />
        </>
      ) : (
        !error && <p>No order reference was provided. Open your checkout return link.</p>
      )}
      <div className='flex flex-wrap gap-5 text-sm underline'>
        <Link href='/cart'>Return to bag</Link>
        <Link href='/shop'>Continue shopping</Link>
        <Link href='/contact'>Contact support</Link>
      </div>
    </section>
  )
}
