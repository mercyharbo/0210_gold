'use client'

import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { Plus, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import type { ProductFormValues } from '@/lib/validations/admin-product'

export function ProductVariants() {
  const { control, register, formState: { errors } } = useFormContext<ProductFormValues>()
  const goldOptions = useWatch({ control, name: 'uses_gold_options' })
  const { fields, append, remove } = useFieldArray({ control, name: 'variants' })
  if (goldOptions) return null

  return (
    <Card className='gap-5 rounded-lg shadow-none'>
      <CardHeader className='border-b border-border pb-4'><CardTitle>Independent variants</CardTitle></CardHeader>
      <CardContent className='flex flex-col gap-4'>
        {fields.map((field, index) => (
          <div key={field.id} className='grid gap-3 rounded-md border border-border p-4 sm:grid-cols-2 lg:grid-cols-4'>
            <Field><FieldLabel>Size</FieldLabel><Input {...register(`variants.${index}.size`)} placeholder='Optional' /></Field>
            <Field><FieldLabel>Colour</FieldLabel><Input {...register(`variants.${index}.color`)} placeholder='Optional' /></Field>
            <Field data-invalid={!!errors.variants?.[index]?.price}>
              <FieldLabel>Price (NGN)</FieldLabel><Input inputMode='numeric' {...register(`variants.${index}.price`)} />
              <FieldError>{errors.variants?.[index]?.price?.message}</FieldError>
            </Field>
            <div className='flex items-end gap-2'>
              <Field className='flex-1'><FieldLabel>Stock</FieldLabel><Input type='number' min={0} step={1} {...register(`variants.${index}.stock`, { valueAsNumber: true })} /></Field>
              <Button type='button' variant='ghost' size='icon' aria-label={`Remove variant ${index + 1}`} onClick={() => remove(index)}><Trash2 className='size-4' /></Button>
            </div>
          </div>
        ))}
        {fields.length < 100 && (
          <Button type='button' variant='outline' onClick={() => append({ size: null, color: null, price: '', stock: 0, image_ids: [] })}>
            <Plus className='size-4' />Add variant
          </Button>
        )}
        {!!errors.variants?.root && <FieldError>{errors.variants.root.message}</FieldError>}
      </CardContent>
    </Card>
  )
}
