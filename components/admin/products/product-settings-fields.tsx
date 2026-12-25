'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { productColorOptions, productLabelOptions, productSizeOptions } from '@/lib/products/product-options'
import { ProductInput, ProductSelect } from './product-input'
import { ProductOptions } from './product-options'
import { useFormContext, useWatch } from 'react-hook-form'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'

export function ProductSettingsFields() {
  const { control, setValue } = useFormContext<ProductFormValues>()
  const weightOptions = useWatch({ control, name: 'uses_gold_options' })
  const availabilityMode = useWatch({ control, name: 'availability_mode' })
  const variants = useWatch({ control, name: 'variants' })
  const supplierAvailable = useWatch({ control, name: 'supplier_available' })
  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'><CardTitle><h2 className='font-sans text-base font-semibold'>Inventory and visibility</h2></CardTitle></CardHeader>
      <CardContent>
        <FieldGroup className='gap-5'>
          {weightOptions ? <p className='text-sm'>Manage stock on each confirmed weight option in Pricing.</p> : variants?.length ? <p className='text-sm'>Stock is calculated from independent variant counts.</p> : <ProductInput name='stock' label='Stock shared across all options' />}
          <Field>
            <FieldLabel htmlFor='availability-mode'>Sourcing method</FieldLabel>
            <Select value={availabilityMode} onValueChange={(value) => setValue('availability_mode', value as 'owned_stock' | 'supplier')}>
              <SelectTrigger id='availability-mode'><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value='owned_stock'>Owned stock</SelectItem><SelectItem value='supplier'>Supplier</SelectItem></SelectContent>
            </Select>
          </Field>
          {availabilityMode === 'supplier' && (
            <Field className='flex-row items-center justify-between'>
              <FieldLabel htmlFor='supplier-available'>Supplier availability</FieldLabel>
              <Switch id='supplier-available' checked={supplierAvailable} onCheckedChange={(checked) => setValue('supplier_available', checked)} />
            </Field>
          )}
          <ProductSelect name='status' label='Status' options={['draft', 'active', 'archived'].map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))} />
          <ProductSelect name='label' label='Product label' placeholder='No label' options={productLabelOptions.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))} />
          <p className='text-xs'>Use Featured to include this product in homepage featured sections. Active products require an active category, a purchase price and an image.</p>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}

export function ProductOptionalFields() {
  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'><CardTitle><h2 className='font-sans text-base font-semibold'>Options and additional details</h2></CardTitle></CardHeader>
      <CardContent>
        <FieldGroup className='gap-5'>
          <div className='grid gap-5 sm:grid-cols-2'>
            <ProductOptions name='sizes' label='Sizes' options={productSizeOptions} />
            <ProductOptions name='colors' label='Colors' options={productColorOptions} />
          </div>
          <ProductInput name='details' label='Product details (one per line)' multiline />
          <ProductInput name='note' label='Additional note' multiline />
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
