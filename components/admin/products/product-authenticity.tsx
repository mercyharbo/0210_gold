'use client'

import { useFormContext, useWatch } from 'react-hook-form'
import { ProductGuideSelector } from './product-guide-selector'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import type { ProductFormValues } from '@/lib/validations/admin-product'

export function ProductAuthenticity() {
  const { control, register, formState: { errors } } = useFormContext<ProductFormValues>()
  const text = useWatch({ control, name: 'authenticity_information' }) ?? ''

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Authenticity information</h2></CardTitle>
      </CardHeader>
      <CardContent className='flex flex-col gap-5'>
        <ProductGuideSelector
          name='authenticity_guide_id'
          kind='authenticity'
          label='Shared authenticity guide'
          placeholder='No authenticity guide'
        />
        <Field data-invalid={!!errors.authenticity_information}>
          <FieldLabel htmlFor='authenticity_information'>Verified details for this product</FieldLabel>
          <Textarea
            id='authenticity_information'
            maxLength={5000}
            placeholder='Enter verified information about the product material, purity or supporting documentation.'
            {...register('authenticity_information')}
            className='min-h-28 rounded-md'
            aria-invalid={!!errors.authenticity_information}
          />
          <div className='flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600'>
            <span>Leave blank to show only the selected guide, if any.</span>
            <span className='tabular-nums'>{text.length.toLocaleString()} / 5,000</span>
          </div>
          <FieldError>{errors.authenticity_information?.message}</FieldError>
        </Field>
      </CardContent>
    </Card>
  )
}
