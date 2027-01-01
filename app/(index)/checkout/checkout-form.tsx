'use client'

import { useEffect } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import Link from '@/components/storefront/navigation-link'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { CheckoutLoading } from '@/components/checkout/checkout-loading'
import { CheckoutDetailsForm } from '@/components/checkout/checkout-details-form'
import { useAccountProfile } from '@/hooks/use-account-endpoint'
import type { AccountProfile } from '@/types/account'
import type { CheckoutType } from '@/types/commerce'
import { checkoutIdentity } from '@/lib/commerce/checkout-state'
import { checkoutDetailsSchema, type CheckoutDetails } from '@/lib/validations/checkout-details'
import { useCart } from '@/stores/hooks/use-cart'

export function CheckoutForm() {
  const { isHydrated } = useCart()
  const profileRead = useAccountProfile()
  const profile = profileRead.data?.data
  const identity = checkoutIdentity(Boolean(profile), profileRead.error, profileRead.isLoading)

  if (!isHydrated || profileRead.isLoading) return <CheckoutLoading />

  return (
    <section className='mx-auto flex w-full max-w-screen-2xl flex-col gap-10 px-6 py-10 md:gap-14 lg:px-12'>
      <div className='flex flex-col items-start gap-5'>
        <Link href='/cart' className='text-sm underline underline-offset-4'>
          Back to bag
        </Link>
        <h1 className='text-2xl font-semibold leading-snug md:text-4xl'>Checkout</h1>
        <aside aria-label='Test checkout' className='flex max-w-2xl flex-col gap-2 border-l-2 border-primary bg-gray-50 p-4 text-sm leading-relaxed'>
          <p className='font-semibold'>Test checkout only</p>
          <p>
            Use test details only. No money will be taken and no items will be delivered.
            For a real purchase,{' '}
            <Link href='/contact' className='underline underline-offset-4'>
              contact 0210 Gold
            </Link>.
          </p>
        </aside>
      </div>
      {identity.ready ? (
        <CustomerCheckout
          key={profile?.id ?? 'guest'}
          checkoutType={identity.checkoutType}
          profile={profile}
        />
      ) : (
        <ApiFeedback
          error
          message={profileRead.error?.message || 'Your account could not be checked. Please try again.'}
          onRetry={() => {
            void profileRead.mutate()
          }}
          isRetrying={profileRead.isValidating}
        />
      )}
    </section>
  )
}

function CustomerCheckout({ profile, checkoutType }: { profile?: AccountProfile; checkoutType: CheckoutType }) {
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

  useEffect(() => {
    if (!profile || checkoutType !== 'signed_in') return
    form.setValue('email', profile.email)
    if (!form.getFieldState('recipient_name').isDirty) form.setValue('recipient_name', profile.name)
    if (!form.getFieldState('phone').isDirty) form.setValue('phone', profile.phone || '')
  }, [profile, checkoutType, form])

  return (
    <FormProvider {...form}>
      <CheckoutDetailsForm checkoutType={checkoutType} />
    </FormProvider>
  )
}
