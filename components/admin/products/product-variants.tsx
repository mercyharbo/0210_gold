'use client'

import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { Plus, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { productColorOptions, productSizeOptions } from '@/lib/products/product-options'
import type { ProductFormValues } from '@/lib/validations/admin-product'

export function ProductVariants() {
  const { control, register, formState: { errors } } = useFormContext<ProductFormValues>()
  const goldPricing = useWatch({ control, name: 'is_gold_karat_priced' })
  const karats = useWatch({ control, name: 'gold_karats' })
  const images = useWatch({ control, name: 'images' })
  const { fields, append, remove } = useFieldArray({ control, name: 'variants' })
  if (goldPricing && !fields.length) return null

  return (
    <Card className='gap-5 rounded-lg shadow-none'>
      <CardHeader className='border-b border-border pb-4'><CardTitle>Independent variants</CardTitle></CardHeader>
      <CardContent className='flex flex-col gap-4'>
        <p className='text-xs text-gray-600'>Each configured-price variant needs a size or colour. Use the same dimensions across all variants; the server calculates total stock and the displayed price.</p>
        {fields.map((field, index) => (
          <div key={field.id} className='flex flex-col gap-4 rounded-md border border-border p-4'>
            <div className='grid gap-3 sm:grid-cols-2'>
              {(['size', 'color'] as const).map((dimension) => (
                <Controller key={dimension} control={control} name={`variants.${index}.${dimension}`} render={({ field, fieldState }) => (
                  <Field data-invalid={!!fieldState.error}>
                    <FieldLabel htmlFor={`variant-${index}-${dimension}`}>{dimension === 'size' ? 'Size' : 'Colour'}</FieldLabel>
                    <Select value={field.value ?? '__none__'} onValueChange={(value) => field.onChange(value === '__none__' ? null : value)}>
                      <SelectTrigger id={`variant-${index}-${dimension}`} ref={field.ref} aria-invalid={!!fieldState.error}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value='__none__'>None</SelectItem>
                        {(dimension === 'size' ? productSizeOptions : productColorOptions).map((value) => (
                          <SelectItem key={value} value={value}>{value}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError>{fieldState.error?.message}</FieldError>
                  </Field>
                )} />
              ))}
              <Field data-invalid={!!errors.variants?.[index]?.price}>
                <FieldLabel htmlFor={`variant-${index}-price`}>Price (NGN)</FieldLabel>
                <Input id={`variant-${index}-price`} inputMode='numeric' aria-invalid={!!errors.variants?.[index]?.price} {...register(`variants.${index}.price`)} />
                <FieldError>{errors.variants?.[index]?.price?.message}</FieldError>
              </Field>
              <Field data-invalid={!!errors.variants?.[index]?.stock}>
                <FieldLabel htmlFor={`variant-${index}-stock`}>Stock</FieldLabel>
                <Input id={`variant-${index}-stock`} type='number' min={0} max={2147483647} step={1}
                  aria-invalid={!!errors.variants?.[index]?.stock} {...register(`variants.${index}.stock`, { valueAsNumber: true })} />
                <FieldError>{errors.variants?.[index]?.stock?.message}</FieldError>
              </Field>
            </div>
            <Controller control={control} name={`variants.${index}.image_ids`} render={({ field, fieldState }) => (
              <fieldset className='flex flex-col gap-2'>
                <legend className='text-sm font-medium'>Variant images (optional)</legend>
                <p className='text-xs text-gray-600'>No selection inherits the full product gallery.</p>
                {(field.value ?? []).filter((id) => !images.some((image) => image.media_id === id)).map((id) => (
                  <Button key={id} variant='outline' type='button' onClick={() => field.onChange((field.value ?? []).filter((value) => value !== id))}>
                    Remove unavailable image reference
                  </Button>
                ))}
                {images.map((image) => (
                  <label key={image.media_id} className='flex items-center gap-2 text-sm'>
                    <input type='checkbox' checked={(field.value ?? []).includes(image.media_id)}
                      onChange={(event) => field.onChange(event.target.checked
                        ? [...(field.value ?? []), image.media_id]
                        : (field.value ?? []).filter((id) => id !== image.media_id))} />
                    {image.alt}
                  </label>
                ))}
                <FieldError>{fieldState.error?.message}</FieldError>
              </fieldset>
            )} />
            <Button type='button' variant='outline' onClick={() => remove(index)}>
              <Trash2 className='size-4' />Remove variant {index + 1}
            </Button>
          </div>
        ))}
        {!!karats.length && <p className='text-sm'>Clear selected karats before adding configured-price variants.</p>}
        {fields.length < 100 && (
          <Button type='button' variant='outline' disabled={goldPricing || !!karats.length}
            onClick={() => append({ size: null, color: null, price: '', stock: 0, image_ids: [] })}>
            <Plus className='size-4' />Add variant
          </Button>
        )}
        <FieldError>{errors.variants?.message || errors.variants?.root?.message}</FieldError>
      </CardContent>
    </Card>
  )
}
