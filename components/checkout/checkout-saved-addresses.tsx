'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAccountAddresses } from '@/hooks/use-account-endpoint'
import { checkoutAddressFields, checkoutAddressValues, matchesCheckoutAddress } from '@/lib/commerce/checkout-address'
import { readCheckoutRecovery } from '@/lib/commerce/recovery'
import type { AccountAddress } from '@/lib/validations/account-address'
import type { CheckoutDetails } from '@/lib/validations/checkout-details'

export function CheckoutSavedAddresses({ enabled, disabled = false }: {
  enabled: boolean
  disabled?: boolean
}) {
  const { data, error, isLoading, isValidating, mutate } = useAccountAddresses(enabled)
  const form = useFormContext<CheckoutDetails>()
  const values = useWatch({ control: form.control })
  const [choice, setChoice] = useState<string | null>(null)
  const consideredDefault = useRef(false)

  const addresses = data?.data
  const selectedAddress = choice === 'manual' ? undefined : addresses?.find((address) =>
    (!choice || address.id === choice) && matchesCheckoutAddress(values, address),
  )

  const applyAddress = useCallback((address: AccountAddress) => {
    const fields = checkoutAddressValues(address)
    for (const name of checkoutAddressFields) {
      form.setValue(name, fields[name], { shouldDirty: true, shouldTouch: true })
    }
    void form.trigger([...checkoutAddressFields])
  }, [form])

  useEffect(() => {
    if (!enabled || !addresses || error || isLoading || consideredDefault.current) {
      return
    }
    consideredDefault.current = true
    const hasDraft = checkoutAddressFields.some((name) => form.getFieldState(name).isDirty) ||
      (['address_line_1', 'state', 'local_area', 'locality'] as const).some((name) => Boolean(form.getValues(name)))
    if (disabled || choice || hasDraft || readCheckoutRecovery()) {
      return
    }
    const defaultAddress = addresses.find((address) => address.is_default)
    if (defaultAddress) {
      applyAddress(defaultAddress)
    }
  }, [enabled, addresses, error, isLoading, disabled, choice, form, applyAddress])

  function handleSelectAddress(id: string) {
    if (disabled || error) {
      return
    }
    if (id === 'manual') {
      setChoice('manual')
      return
    }
    const address = addresses?.find((entry) => entry.id === id)
    if (address) {
      setChoice(id)
      applyAddress(address)
    }
  }

  if (!enabled) {
    return null
  }

  return (
    <div className='flex min-w-0 flex-col gap-3'>
      {isLoading && !addresses && <p role='status' className='text-sm'>Loading saved addresses...</p>}
      {error && (
        <ApiFeedback
          error
          message={error.message}
          onRetry={() => void mutate()}
          isRetrying={isValidating}
        />
      )}
      {addresses && addresses.length > 0 && (
        <Field className='min-w-0 gap-2'>
          <FieldLabel htmlFor='checkout-saved-address'>Saved delivery address</FieldLabel>
          <Select
            value={selectedAddress?.id ?? 'manual'}
            onValueChange={handleSelectAddress}
            disabled={disabled || Boolean(error)}
          >
            <SelectTrigger
              id='checkout-saved-address'
              className='h-auto min-h-12 w-full rounded-none border-gray-200 bg-gray-50 text-left whitespace-normal data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none'
            >
              <SelectValue placeholder='Choose a saved address' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='manual'>Enter address manually</SelectItem>
              {addresses.map((address) => (
                <SelectItem key={address.id} value={address.id} className='whitespace-normal wrap-anywhere'>
                  {[address.label, address.recipient_name, address.local_area, address.state].filter(Boolean).join(' · ')}
                  {address.is_default ? ' · Default' : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className='text-xs leading-5'>You can edit the filled details below without changing your saved address. Extra address details and instructions are included in the street address.</p>
        </Field>
      )}
      {addresses?.length === 0 && !error && <p className='text-sm'>No saved addresses yet. Enter your delivery details below.</p>}
      {error && <p className='text-sm'>You can still enter your delivery details manually.</p>}
    </div>
  )
}
