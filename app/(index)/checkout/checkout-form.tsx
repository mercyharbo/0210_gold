'use client'

import Link from '@/components/storefront/navigation-link'
import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormProvider, useForm, useWatch } from 'react-hook-form'

import { OrderSummary } from '@/components/cart/order-summary'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { CheckoutLoading } from '@/components/checkout/checkout-loading'
import { CheckoutPaymentSelector } from '@/components/checkout/checkout-payment-selector'
import { CheckoutShippingForm } from '@/components/checkout/checkout-shipping-form'
import { CheckoutOwnerChoice } from '@/components/checkout/checkout-owner-choice'
import { CheckoutPayment } from '@/components/checkout/checkout-payment'
import { useAccountProfile } from '@/hooks/use-account-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { cartLines } from '@/lib/commerce/cart'
import { checkoutFieldNames, checkoutQuoteBody } from '@/lib/commerce/checkout'
import { trackEcommerce } from '@/lib/analytics/events'
import { cartAnalyticsItem, pricedAnalyticsItem } from '@/lib/analytics/items'
import { checkoutDetailsSchema, type CheckoutDetails } from '@/lib/validations/checkout-details'
import { useCart } from '@/stores/hooks/use-cart'
import { useToast } from '@/stores/hooks/use-toast'
import type { CheckoutQuote, CheckoutQuoteBody, CheckoutType, GuestCheckoutSession } from '@/types/commerce'

export function CheckoutForm() {
  const { items, isHydrated } = useCart()
  const profileRead = useAccountProfile()
  const profile = profileRead.data?.data
  const { toast } = useToast()
  const [choice, setChoice] = useState<CheckoutType | null>(null)
  const checkoutType = choice || (profile ? 'signed_in' : 'guest')
  const [quotedInput, setQuotedInput] = useState('')
  const [expiredQuote, setExpiredQuote] = useState('')
  const quoteRequest = useApiRequest<CheckoutQuote, CheckoutQuoteBody>()
  const guestRequest = useApiRequest<GuestCheckoutSession>()
  const form = useForm<CheckoutDetails>({
    resolver: zodResolver(checkoutDetailsSchema),
    mode: 'onBlur',
    defaultValues: {
      recipient_name: '',
      email: '',
      phone: '',
      address_line_1: '',
      state: '',
      local_area: '',
      locality: '',
    },
  })
  const values = useWatch({ control: form.control })
  let inputKey = ''
  let cartSignature = ''
  let cartError: string | undefined
  try {
    inputKey = JSON.stringify(checkoutQuoteBody(items, values, checkoutType))
    cartSignature = JSON.stringify(cartLines(items))
  } catch (failure) {
    cartError = failure instanceof Error ? failure.message : 'Re-select your bag items.'
  }
  const quoted = quoteRequest.response?.data
  const quote = quotedInput === inputKey && expiredQuote !== quoted?.id ? quoted : undefined
  const busy = form.formState.isSubmitting || quoteRequest.loading || guestRequest.loading

  useEffect(() => {
    if (!profile || checkoutType !== 'signed_in') return
    form.setValue('email', profile.email)
    if (!form.getFieldState('recipient_name').isDirty) form.setValue('recipient_name', profile.name)
    if (!form.getFieldState('phone').isDirty) form.setValue('phone', profile.phone || '')
  }, [profile, checkoutType, form])

  useEffect(() => {
    if (isHydrated && items.length)
      trackEcommerce(
        'begin_checkout',
        items.map((item) => cartAnalyticsItem(item)),
        undefined,
        'checkout:' + cartSignature + ':' + checkoutType,
        undefined,
        { checkout_type: checkoutType },
      )
  }, [isHydrated, items, cartSignature, checkoutType])

  useEffect(() => {
    if (!quoted) return
    const timeout = window.setTimeout(
      () => setExpiredQuote(quoted.id),
      Math.max(0, Date.parse(quoted.expires_at) - Date.now()),
    )
    return () => window.clearTimeout(timeout)
  }, [quoted])

  const handleReviewCheckout = form.handleSubmit(async (details) => {
    if (!items.length || cartError) return
    form.clearErrors()
    try {
      if (checkoutType === 'guest') await guestRequest.execute('post', '/checkout/guest-session')
      const body = checkoutQuoteBody(items, details, checkoutType)
      const response = await quoteRequest.execute('post', '/checkout/quote', body)
      setQuotedInput(JSON.stringify(body))
      if (response.data)
        trackEcommerce(
          'add_shipping_info',
          response.data.items.map(pricedAnalyticsItem),
          undefined,
          'shipping:' + response.data.id,
          response.data.total,
          { checkout_type: checkoutType },
        )
      if (response.message) toast(response.message, 'success')
    } catch (failure) {
      if (failure instanceof ApiError) {
        let focus = true
        for (const [path, messages] of Object.entries(failure.fieldErrors || {})) {
          const name = checkoutFieldNames[path]
          if (name) {
            form.setError(name, { message: messages.join(' ') }, { shouldFocus: focus })
            focus = false
          }
        }
        toast(failure.message, 'error')
      } else if (failure instanceof Error) toast(failure.message, 'error')
    }
  })

  if (!isHydrated) return <CheckoutLoading />

  return (
    <section className='mx-auto flex w-full max-w-screen-2xl flex-col gap-10 px-6 py-10 md:gap-14 lg:px-12'>
      <div className='flex flex-col items-start gap-5'>
        <Link href='/cart' className='text-sm underline underline-offset-4'>
          Back to bag
        </Link>
        <h1 className='text-2xl font-semibold leading-snug md:text-4xl'>Checkout</h1>
      </div>
      {!items.length && (
        <p>
          Your bag is empty.{' '}
          <Link href='/shop' className='underline'>
            Explore the shop
          </Link>
          .
        </p>
      )}
      <ApiFeedback error message={cartError} />
      <FormProvider {...form}>
        <form
          onSubmit={handleReviewCheckout}
          noValidate
          className='grid min-w-0 gap-10 lg:grid-cols-3 lg:items-start lg:gap-12'
        >
          <div className='flex min-w-0 flex-col gap-10 lg:col-span-2'>
            <CheckoutOwnerChoice
              busy={busy}
              hasAccount={Boolean(profile)}
              checkoutType={checkoutType}
              onChange={setChoice}
            />
            <fieldset disabled={busy || !items.length} className='flex min-w-0 flex-col gap-10'>
              <legend className='sr-only'>Delivery and payment details</legend>
              <CheckoutShippingForm signedIn={checkoutType === 'signed_in'} />
              <CheckoutPaymentSelector />
            </fieldset>
          </div>
          <OrderSummary context='checkout' pricing={quote} isLoading={busy}>
            <Button
              type='submit'
              disabled={busy || !items.length || Boolean(cartError)}
              className='h-12 rounded-none'
            >
              {busy ? 'Calculating server total…' : 'Review current total'}
            </Button>
            {quoted && !quote && (
              <p role='status' className='text-sm'>
                The quote expired or your details changed. Review a fresh total before paying.
              </p>
            )}
            <ApiFeedback error message={quoteRequest.error?.message || guestRequest.error?.message} />
            <CheckoutPayment quote={quote} cartSignature={cartSignature} disabled={busy} />
          </OrderSummary>
        </form>
      </FormProvider>
    </section>
  )
}
