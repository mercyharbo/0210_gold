'use client'

import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { useAccountProfile } from '@/hooks/use-account-endpoint'
import { trackingTarget, type OrderTrackingValues } from '@/lib/commerce/order-tracking'
import type { CheckoutType } from '@/types/commerce'
import { OrderTrackingForm } from './order-tracking-form'
import { OrderTrackingResult } from './order-tracking-result'
import { OrderTrackingResultLoading } from './order-tracking-loading'

export function OrderTracking({ initialReference = '', initialCheckoutType = 'signed_in' }: {
  initialReference?: string
  initialCheckoutType?: CheckoutType
}) {
  const { error: accountError, isLoading: accountLoading } = useAccountProfile()
  const [target, setTarget] = useState<OrderTrackingValues | null>(() => trackingTarget(initialReference, initialCheckoutType))
  const checkoutType = target?.checkout_type ?? initialCheckoutType
  const { data, error, isLoading, isValidating, mutate } = useCheckoutOrder(target?.order_reference ?? null, checkoutType)

  const accessDenied = error && [401, 403, 404].includes(error.status)
  const order = target && !accessDenied ? data?.data : undefined
  const showSignIn = !accountLoading && accountError?.status === 401

  function handleTrackOrder(values: OrderTrackingValues) {
    if (isValidating) {
      return
    }
    if (target?.order_reference === values.order_reference && target.checkout_type === values.checkout_type) {
      void mutate()
      return
    }
    setTarget(values)
  }

  return (
    <section className='mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12 md:gap-14 md:py-16'>
      <div className='flex max-w-2xl flex-col gap-4'>
        <h1 className='text-3xl font-semibold leading-snug'>Track your order</h1>
        <p className='text-base leading-7'>Use your order reference and the access you used when purchasing to see your delivery updates.</p>
      </div>

      <div className='grid min-w-0 gap-10 lg:grid-cols-2 lg:gap-16'>
        <div className='flex min-w-0 flex-col items-start gap-6'>
          <OrderTrackingForm
            defaults={{ order_reference: initialReference, checkout_type: initialCheckoutType }}
            busy={isLoading || isValidating}
            onTrack={handleTrackOrder}
            onDraftChange={() => setTarget(null)}
          />
          <p className='text-sm leading-6'>
            Account purchases require you to sign in. Guest purchases can only be accessed in the original browser while its checkout access remains available.
          </p>
          <div className='flex w-full flex-col gap-3 border-t border-gray-200 py-6 text-sm'>
            <h2 className='text-base font-medium'>Need a hand?</h2>
            {showSignIn && (
              <Link href='/login' className='w-fit underline underline-offset-4 hover:text-primary'>
                Sign in to your account
              </Link>
            )}
            <Link href='/contact' className='w-fit underline underline-offset-4 hover:text-primary'>Contact order support</Link>
          </div>
        </div>

        <div className='flex min-w-0 flex-col gap-6 bg-gray-50 p-6 md:p-8'>
          {!target && <p className='text-sm leading-6'>Enter your reference and choose the matching purchase type to see your order.</p>}
          {target && isLoading && !order && <OrderTrackingResultLoading />}
          {target && error && (
            <ApiFeedback error message={error.message} onRetry={() => void mutate()} isRetrying={isValidating} />
          )}
          {target && error?.status === 401 && (
            <p className='text-sm leading-6'>
              {checkoutType === 'guest'
                ? 'Use the browser where you placed this guest order. If its access has expired or is missing, contact support.'
                : 'Sign in to the account used for this purchase, then return here to check your order.'}
            </p>
          )}
          {order && (
            <>
              <Button
                type='button'
                variant='outline'
                size='sm'
                disabled={isValidating}
                aria-busy={isValidating}
                className='self-start gap-2 rounded-none'
                onClick={() => void mutate()}
              >
                <RefreshCw aria-hidden='true' className={`size-4 ${isValidating ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                {isValidating ? 'Refreshing...' : 'Refresh order'}
              </Button>
              <OrderTrackingResult order={order} />
            </>
          )}
        </div>
      </div>
    </section>
  )
}
