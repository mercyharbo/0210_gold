'use client'

import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { RemoveSelection } from './product-edit-controls'
import type { CatalogProduct } from '@/types/catalog'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { namedSizeOptions, productColorOptions } from '@/lib/products/product-options'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { VariantImageSelector } from './variants/variant-image-selector'

export function ProductVariants({ product }: { product?: CatalogProduct }) {
  const { control, register, setValue, formState: { errors } } = useFormContext<ProductFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'variants', keyName: 'formKey' })
  const structure = useWatch({ control, name: 'variant_structure' })

  const rows = useWatch({ control, name: 'variants' })
  const saved = useWatch({ control, name: 'variant_revision' }) > 0
  const showSize = structure === 'size' || structure === 'both'
  const showColor = structure === 'color' || structure === 'both'

  return (
    <div className='flex min-w-0 flex-col gap-4'>
      <p className='rounded-md border border-border bg-gray-50 px-3 py-2 text-xs text-gray-700'>
        {saved ? 'Saved combinations retain their original size and colour.' : 'Save variants as drafts until customers can purchase individual options.'}
        {' '}Prices and stock come from the rows below.
      </p>

      {product && !saved && (
        <p role='status' className='text-sm text-foreground'>
          Allocated {rows.reduce((count, row) => count + (Number(row.stock) || 0), 0)} of {product.stock} recorded pieces.
        </p>
      )}

      <Controller
        name='variant_structure'
        control={control}
        render={({ field }) => (
          <fieldset className='flex flex-col gap-2'>
            <legend className='text-sm font-medium text-foreground'>Variant structure</legend>
            <div className='flex flex-wrap gap-3'>
              {([
                { value: 'size', label: 'Size only' },
                { value: 'color', label: 'Colour only' },
                { value: 'both', label: 'Size and colour' },
              ] as const).map((option) => (
                <label key={option.value} className='flex cursor-pointer items-center gap-2 text-sm'>
                  <input
                    type='radio'
                    name='variant_structure'
                    disabled={saved}
                    checked={field.value === option.value}
                    onChange={() => {
                      if (fields.length && option.value !== 'both' &&
                          !window.confirm('Changing the variant structure clears excluded sizes or colours. Continue?')) return
                      field.onChange(option.value)
                      if (option.value === 'size') {
                        fields.forEach((_, idx) => setValue(`variants.${idx}.color`, ''))
                      } else if (option.value === 'color') {
                        fields.forEach((_, idx) => setValue(`variants.${idx}.size`, ''))
                      }
                    }}
                    className='size-4 accent-primary'
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      />

      <div className='flex flex-col gap-3'>
        {fields.map((row, index) => (
          <div key={row.formKey} className='flex min-w-0 flex-col gap-3 rounded-md border border-border p-4'>
            <div className='flex items-center justify-between gap-2'>
              <span className='text-sm font-medium text-foreground'>Variant {index + 1}</span>
              {row.id && (
                <span className='break-all text-xs text-gray-600'>
                  {product?.variants?.find((item) => item.id === row.id)?.sku}
                </span>
              )}
              <RemoveSelection
                label={`variant ${index + 1}`}
                savedStock={row.id ? product?.variants?.find((item) => item.id === row.id)?.stock : undefined}
                onRemove={() => remove(index)}
              />
            </div>

            <div className='grid gap-3 sm:grid-cols-2'>
              {showSize && (
                <Field data-invalid={!!errors.variants?.[index]?.size}>
                  <FieldLabel htmlFor={`variant-size-${index}`}>Size</FieldLabel>
                  <Input
                    id={`variant-size-${index}`}
                    readOnly={Boolean(row.id)}
                    list='supported-product-sizes'
                    placeholder='e.g. s, m, 38, 7.5'
                    {...register(`variants.${index}.size`)}
                    className='h-10 rounded-md'
                    aria-invalid={!!errors.variants?.[index]?.size}
                  />
                  <FieldError>{errors.variants?.[index]?.size?.message}</FieldError>
                </Field>
              )}

              {showColor && (
                <Controller
                  control={control}
                  name={`variants.${index}.color`}
                  render={({ field }) => (
                    <Field data-invalid={!!errors.variants?.[index]?.color}>
                      <FieldLabel htmlFor={`variant-color-${index}`}>Colour</FieldLabel>
                      <Select disabled={Boolean(row.id)} value={field.value || '__none__'} onValueChange={(value) => field.onChange(value === '__none__' ? '' : value)}>
                        <SelectTrigger id={`variant-color-${index}`} ref={field.ref} size='md' className='w-full rounded-md' aria-invalid={!!errors.variants?.[index]?.color}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value='__none__'>Choose colour</SelectItem>
                          {productColorOptions.map((color) => (
                            <SelectItem key={color} value={color} className='capitalize'>
                              {color.charAt(0).toUpperCase() + color.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldError>{errors.variants?.[index]?.color?.message}</FieldError>
                    </Field>
                  )}
                />
              )}

              <Field data-invalid={!!errors.variants?.[index]?.price}>
                <FieldLabel htmlFor={`variant-price-${index}`}>Price (Ã¢â€šÂ¦)</FieldLabel>
                <Input
                  id={`variant-price-${index}`}
                  inputMode='numeric'
                  placeholder='25000'
                  {...register(`variants.${index}.price`)}
                  className='h-10 rounded-md'
                  aria-invalid={!!errors.variants?.[index]?.price}
                />
                <FieldError>{errors.variants?.[index]?.price?.message}</FieldError>
              </Field>

              <Field data-invalid={!!errors.variants?.[index]?.stock}>
                <FieldLabel htmlFor={`variant-stock-${index}`}>Stock (pieces)</FieldLabel>
                <Input
                  id={`variant-stock-${index}`}
                  type='number'
                  min={0}
                  step={1}
                  {...register(`variants.${index}.stock`, { valueAsNumber: true })}
                  className='h-10 rounded-md'
                  aria-invalid={!!errors.variants?.[index]?.stock}
                />
                <FieldError>{errors.variants?.[index]?.stock?.message}</FieldError>
              </Field>
            </div>

            <VariantImageSelector index={index} />
          </div>
        ))}
      </div>

      <datalist id='supported-product-sizes'>
        {namedSizeOptions.map((size) => <option key={size} value={size} />)}
      </datalist>

      <FieldError>{errors.variants?.message || errors.variants?.root?.message}</FieldError>

      <div className='flex flex-wrap items-center justify-between gap-2'>
        <Button
          type='button'
          variant='outline'
          disabled={fields.length >= 100}
          className='rounded-md'
          onClick={() => append({ size: '', color: '', price: '', stock: 0, image_ids: [] })}
        >
          <Plus className='size-4' />
          Add variant
        </Button>
        <span className='text-xs text-gray-600 tabular-nums'>{fields.length} of 100 variants</span>
      </div>
    </div>
  )
}
