'use client'

import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { useCatalogGoldPurities } from '@/hooks/use-catalog-endpoint'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { Button } from '@/components/ui/button'
import { ProductSelect } from './product-input'
import { ProductOptions } from './product-options'

function LegacyGoldFields() {
  const { control } = useFormContext<ProductFormValues>()
  const selected = useWatch({ control, name: 'gold_karats' })
  const purities = useCatalogGoldPurities()
  const enabled = (purities.data?.data ?? []).filter((row) => row.is_active).map((row) => row.karat)

  return (
    <>
      <ProductOptions name='gold_karats' label='Karats' options={[...new Set([...enabled, ...selected])]} />
      <ProductSelect
        name='pricing_type'
        label='Price presentation'
        options={[{ value: 'fixed', label: 'Fixed' }, { value: 'starting_from', label: 'Starting from' }]}
      />
    </>
  )
}

const charges = ['making_charge', 'retail_addition_fixed', 'retail_addition_per_gram', 'retail_addition_percent'] as const

function GoldCharges() {
  const { control, setValue, formState: { errors } } = useFormContext<ProductFormValues>()
  const amounts = useWatch({ control, name: charges })

  function clearCharges() {
    for (const name of charges) {
      setValue(name, '0', { shouldDirty: true, shouldValidate: true })
    }
  }

  return (
    <div className='grid gap-2 text-sm sm:col-span-full'>
      <p>The selling rate per gram includes workmanship and profit. No product charges are added.</p>
      {amounts.some((value) => Number(value) !== 0) && (
        <>
          <p>Previous charges to review (NGN) - making {amounts[0]}, fixed {amounts[1]}, per gram {amounts[2]}, percentage {amounts[3]}%.</p>
          <Button type='button' variant='outline' onClick={clearCharges}>Clear previous charges</Button>
          <FieldError>{errors.making_charge?.message}</FieldError>
        </>
      )}
    </div>
  )
}

export function ProductGoldSettings({ legacy }: { legacy: boolean }) {
  const { control } = useFormContext<ProductFormValues>()

  return (
    <>
      {legacy && <LegacyGoldFields />}
      <GoldCharges />
      <Controller
        name='show_gold_breakdown'
        control={control}
        render={({ field, fieldState }) => (
          <Field>
            <div className='flex items-center justify-between gap-3'>
              <FieldLabel htmlFor='show-gold-breakdown'>Show gold price breakdown</FieldLabel>
              <Switch
                id='show-gold-breakdown'
                ref={field.ref}
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            </div>
            <p className='text-xs text-gray-600'>Publishing a breakdown requires approved selling rates for all selected karats.</p>
            <FieldError>{fieldState.error?.message}</FieldError>
          </Field>
        )}
      />
    </>
  )
}
