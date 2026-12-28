'use client'

import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup } from '@/components/ui/field'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { ProductInput } from './product-input'

export function ProductInventorySource({ editing }: { editing: boolean }) {
  const { control, setValue, formState: { errors } } = useFormContext<ProductFormValues>()
  const availabilityMode = useWatch({ control, name: 'availability_mode' })
  const usesGoldOptions = useWatch({ control, name: 'uses_gold_options' })
  const usesVariants = useWatch({ control, name: 'uses_variants' })
  const showSharedStock = !usesGoldOptions && !usesVariants

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Availability</h2></CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-5'>
          <Controller
            name='availability_mode'
            control={control}
            render={({ field }) => (
              <fieldset className='flex flex-col gap-3'>
                <legend className='text-sm font-medium text-foreground'>Inventory source</legend>
                <label className='flex cursor-pointer items-start gap-2.5 rounded-md border border-border p-3 text-sm'>
                  <input
                    type='radio'
                    name='availability_mode'
                    checked={field.value === 'owned_stock'}
                    onChange={() => {
                      field.onChange('owned_stock')
                      setValue('supplier_available', false, { shouldDirty: true })
                    }}
                    className='size-4 accent-primary'
                  />
                  <span className='flex flex-col gap-0.5'>
                    <span className='font-medium text-foreground'>Owned stock</span>
                    <span className='text-xs text-gray-600'>Products physically held by 0210 Gold.</span>
                  </span>
                </label>
                <label className='flex cursor-pointer items-start gap-2.5 rounded-md border border-border p-3 text-sm'>
                  <input
                    type='radio'
                    name='availability_mode'
                    checked={field.value === 'supplier'}
                    onChange={() => field.onChange('supplier')}
                    className='size-4 accent-primary'
                  />
                  <span className='flex flex-col gap-0.5'>
                    <span className='font-medium text-foreground'>Supplier-backed</span>
                    <span className='text-xs text-gray-600'>Products fulfilled through an approved supplier subject to order acceptance.</span>
                  </span>
                </label>
                <FieldError>{errors.availability_mode?.message}</FieldError>
              </fieldset>
            )}
          />

          {availabilityMode === 'supplier' && (
            <Controller
              name='supplier_available'
              control={control}
              render={({ field }) => (
                <Field>
                  <label className='flex cursor-pointer items-center gap-2.5 text-sm'>
                    <input
                      type='checkbox'
                      checked={field.value}
                      onChange={(event) => field.onChange(event.target.checked)}
                      className='size-4 rounded border-gray-300 accent-primary'
                    />
                    <span className='font-medium text-foreground'>Available through supplier</span>
                  </label>
                  <p className='text-xs text-gray-600'>
                    Allow purchasing while recorded stock is zero. This does not guarantee supplier inventory.
                  </p>
                </Field>
              )}
            />
          )}

          {editing && (
            <p className='text-sm text-gray-600'>
              Stock is read-only here. Use Adjust stock in Inventory for owned pieces. New options start at zero.
            </p>
          )}
          {showSharedStock ? (
            <ProductInput readOnly={editing} name='stock' label='Recorded stock (pieces)' />
          ) : (
            <p className='text-xs text-gray-600'>
              {usesVariants
                ? 'Stock is shown per variant in Pricing and inventory.'
                : 'Stock is shown per gold option in Pricing and inventory.'}
            </p>
          )}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
