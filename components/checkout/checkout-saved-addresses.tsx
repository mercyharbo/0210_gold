'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAccountAddresses } from '@/hooks/use-account-endpoint'
import { checkoutAddressFields, checkoutAddressValues, matchesCheckoutAddress } from '@/lib/commerce/checkout-address'
import { readCheckoutRecovery } from '@/lib/commerce/recovery'
import type { AccountAddress } from '@/lib/validations/account-address'
import type { CheckoutDetails } from '@/lib/validations/checkout-details'

function addressLabel(address: AccountAddress) {
  const street = [address.address_line_1, address.address_line_2].filter(Boolean).join(', ')
  const preview = street.length > 100 ? street.slice(0, 100) + '…' : street

  return [
    address.label,
    address.recipient_name,
    preview,
    address.local_area,
    address.state,
    address.is_default ? 'Default' : null,
  ].filter(Boolean).join(' · ')
}

export function CheckoutSavedAddresses({ enabled, disabled = false }: {
  enabled: boolean
  disabled?: boolean
}) {
  const { data, error, isLoading, isValidating, mutate } = useAccountAddresses(enabled, {
    revalidateOnMount: false,
  })
  const form = useFormContext<CheckoutDetails>()
  const values = useWatch({ control: form.control })
  const [choice, setChoice] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const consideredDefault = useRef(false)

  // A cached address book can predate a change to the default. Wait for this checkout's read.
  useEffect(() => {
    if (!enabled) return

    let active = true
    void mutate()
      .then(() => {
        if (active) {
          setChecked(true)
        }
      })
      .catch(() => undefined)

    return () => { active = false }
  }, [enabled, mutate])

  const refreshing = isLoading || isValidating
  const addresses = checked && !error ? data?.data : undefined
  const waiting = !checked || (refreshing && !addresses)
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
    if (!enabled || !addresses || refreshing || consideredDefault.current) {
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
  }, [enabled, addresses, refreshing, disabled, choice, form, applyAddress])

  function handleSelectAddress(id: string) {
    if (disabled || !addresses || refreshing) {
      return
    }
    if (id === 'manual') {
      setChoice('manual')
      return
    }
    const address = addresses.find((entry) => entry.id === id)
    if (address) {
      setChoice(id)
      applyAddress(address)
    }
  }

  async function refreshAddresses() {
    if (disabled || refreshing) return

    try {
      await mutate()
      setChecked(true)
    } catch {
      // Keep manual delivery fields intact while SWR displays the error.
    }
  }

  if (!enabled) {
    return null
  }

  return (
    <div className='flex min-w-0 flex-col gap-3'>
      {!error && waiting && <p role='status' className='text-sm'>Loading saved addresses...</p>}
      {error && (
        <ApiFeedback
          error
          message={error.message}
          onRetry={() => void refreshAddresses()}
          isRetrying={refreshing}
        />
      )}
      {addresses && (
        <div className='flex flex-wrap items-center justify-between gap-2'>
          {addresses.length > 0 ? (
            <FieldLabel htmlFor='checkout-saved-address'>Saved delivery address</FieldLabel>
          ) : (
            <p className='text-sm'>No saved addresses yet. Enter your delivery details below.</p>
          )}
          <Button
            type='button'
            variant='link'
            className='min-h-10 px-0 text-sm underline underline-offset-4'
            onClick={() => void refreshAddresses()}
            disabled={disabled || refreshing}
          >
            {refreshing ? 'Refreshing…' : 'Refresh addresses'}
          </Button>
        </div>
      )}
      {addresses && addresses.length > 0 && (
        <Field className='min-w-0 gap-2'>
          <Select
            value={selectedAddress?.id ?? 'manual'}
            onValueChange={handleSelectAddress}
            disabled={disabled || refreshing}
          >
            <SelectTrigger
              id='checkout-saved-address'
              aria-describedby='checkout-saved-address-help'
              className='h-auto min-h-12 w-full min-w-0 wrap-anywhere rounded-none border-gray-200 bg-gray-50 text-left whitespace-normal data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none'
            >
              <SelectValue placeholder='Choose a saved address' />
            </SelectTrigger>
            <SelectContent position='popper' className='w-(--radix-select-trigger-width)'>
              <SelectItem value='manual'>Enter address manually</SelectItem>
              {addresses.map((address) => (
                <SelectItem key={address.id} value={address.id} className='whitespace-normal wrap-anywhere'>
                  {addressLabel(address)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p id='checkout-saved-address-help' className='text-xs leading-5'>
            Choosing an address fills the recipient, phone and delivery details. Edits apply only to this order.
            Check the street address for any saved delivery instructions.
          </p>
        </Field>
      )}
      {error && <p className='text-sm'>You can still enter your delivery details manually.</p>}
    </div>
  )
}
