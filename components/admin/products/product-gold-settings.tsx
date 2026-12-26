'use client'

import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { useCatalogGoldPurities } from '@/hooks/use-catalog-endpoint'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { ProductInput, ProductSelect } from './product-input'
import { ProductOptions } from './product-options'

function LegacyGoldFields() {
  const { control } = useFormContext<ProductFormValues>()
  const selected = useWatch({ control, name: 'gold_karats' })
  const purities = useCatalogGoldPurities()
  const enabled = (purities.data?.data ?? []).filter((row) => row.is_active).map((row) => row.karat)

  return (
    <>
      <ProductInput name='making_charge' label='Making charge (₦)' />
      <ProductOptions name='gold_karats' label='Karats' options={[...new Set([...enabled, ...selected])]} />
      <ProductSelect
        name='pricing_type'
        label='Price presentation'
        options={[{ value: 'fixed', label: 'Fixed' }, { value: 'starting_from', label: 'Starting from' }]}
      />
    </>
  )
}

export function ProductGoldSettings({ legacy }: { legacy: boolean }) {
  const { control } = useFormContext<ProductFormValues>()

  return (
    <>
      {legacy && <LegacyGoldFields />}
      <ProductInput name='retail_addition_fixed' label='Fixed retail addition (₦)' />
      <ProductInput name='retail_addition_per_gram' label='Retail addition per gram (₦)' />
      <ProductInput name='retail_addition_percent' label='Retail addition (%)' />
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
