'use client'

import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { productAudienceOptions, productLabelOptions, productTypeOptions } from '@/lib/products/product-options'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { ProductSelect } from './product-input'

export function ProductClassification() {
  const { control, formState: { errors } } = useFormContext<ProductFormValues>()
  const savedVariants = useWatch({ control, name: 'variant_revision' }) > 0
  const usesVariants = useWatch({ control, name: 'uses_variants' })

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Status and classification</h2></CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-5'>
          <Controller
            name='status'
            control={control}
            render={({ field }) => (
              <Field data-invalid={!!errors.status}>
                <FieldLabel htmlFor='status'>Status</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id='status' ref={field.ref} size='lg' className='w-full rounded-md' aria-invalid={!!errors.status}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value='draft'>Draft</SelectItem>
                      <SelectItem value='active' disabled={usesVariants}>Active</SelectItem>
                      <SelectItem value='archived' disabled={usesVariants && !savedVariants}>Archived</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {usesVariants && !savedVariants && (
                  <p className='text-xs text-gray-600'>
                    Save variants as drafts until customers can select and purchase them.
                  </p>
                )}
                <FieldError>{errors.status?.message}</FieldError>
              </Field>
            )}
          />

          <Controller
            name='product_type'
            control={control}
            render={({ field }) => (
              <Field data-invalid={!!errors.product_type}>
                <FieldLabel htmlFor='product_type'>Product type</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id='product_type' ref={field.ref} size='lg' className='w-full rounded-md' aria-invalid={!!errors.product_type}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {productTypeOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FieldError>{errors.product_type?.message}</FieldError>
              </Field>
            )}
          />

          <Controller
            name='audiences'
            control={control}
            render={({ field }) => (
              <fieldset className='flex flex-col gap-2.5'>
                <legend className='text-sm font-medium text-foreground'>Target audience</legend>
                <div className='flex flex-wrap gap-3'>
                  {productAudienceOptions.map((option) => {
                    const checked = field.value.includes(option.value)
                    return (
                      <label key={option.value} className='flex cursor-pointer items-center gap-2 text-sm'>
                        <input
                          type='checkbox'
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? field.value.filter((item) => item !== option.value)
                              : [...field.value, option.value]
                            field.onChange(next)
                          }}
                          className='size-4 rounded border-gray-300 accent-primary'
                        />
                        <span>{option.label}</span>
                      </label>
                    )
                  })}
                </div>
                <FieldError>{errors.audiences?.message}</FieldError>
              </fieldset>
            )}
          />

          <ProductSelect
            name='label'
            label='Product label'
            placeholder='No label'
            options={productLabelOptions.map((value) => ({
              value,
              label: value.charAt(0).toUpperCase() + value.slice(1),
            }))}
          />
          <p className='text-xs text-gray-600'>
            Use Featured to include this product in homepage featured sections. Active products require an active category, a purchase price and an image.
          </p>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
