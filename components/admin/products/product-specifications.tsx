'use client'

import { useFormContext, useWatch } from 'react-hook-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { ProductInput } from './product-input'

export function ProductSpecifications() {
  const { control, register, formState: { errors } } = useFormContext<ProductFormValues>()
  const usesGoldOptions = useWatch({ control, name: 'uses_gold_options' })
  const usesVariants = useWatch({ control, name: 'uses_variants' })
  const isGoldPriced = useWatch({ control, name: 'is_gold_karat_priced' })

  const showStandaloneWeight = !usesGoldOptions && !usesVariants

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Specifications</h2></CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-5'>
          <Field data-invalid={!!errors.material}>
            <FieldLabel htmlFor='material'>Material</FieldLabel>
            <Input
              id='material'
              maxLength={300}
              placeholder='Gold, leather, cotton...'
              {...register('material')}
              className='h-11 rounded-md'
              aria-invalid={!!errors.material}
            />
            <FieldError>{errors.material?.message}</FieldError>
          </Field>

          <div className='grid gap-4 sm:grid-cols-2'>
            <Field data-invalid={!!errors.length_mm}>
              <FieldLabel htmlFor='length_mm'>Length (mm)</FieldLabel>
              <Input
                id='length_mm'
                inputMode='decimal'
                placeholder='Optional'
                {...register('length_mm')}
                className='h-11 rounded-md'
                aria-invalid={!!errors.length_mm}
              />
              <FieldError>{errors.length_mm?.message}</FieldError>
            </Field>

            <Field data-invalid={!!errors.width_mm}>
              <FieldLabel htmlFor='width_mm'>Width (mm)</FieldLabel>
              <Input
                id='width_mm'
                inputMode='decimal'
                placeholder='Optional'
                {...register('width_mm')}
                className='h-11 rounded-md'
                aria-invalid={!!errors.width_mm}
              />
              <FieldError>{errors.width_mm?.message}</FieldError>
            </Field>

            <Field data-invalid={!!errors.height_mm}>
              <FieldLabel htmlFor='height_mm'>Height (mm)</FieldLabel>
              <Input
                id='height_mm'
                inputMode='decimal'
                placeholder='Optional'
                {...register('height_mm')}
                className='h-11 rounded-md'
                aria-invalid={!!errors.height_mm}
              />
              <FieldError>{errors.height_mm?.message}</FieldError>
            </Field>

            {showStandaloneWeight && (
              <ProductInput
                name='gold_weight_grams'
                label={isGoldPriced ? 'Gold weight (g)' : 'Weight (g, optional)'}
                placeholder='Optional'
              />
            )}
          </div>

          <ProductInput name='details' label='Additional details (one per line)' multiline />
          <ProductInput name='note' label='Additional note (optional)' multiline />
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
