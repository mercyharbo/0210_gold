'use client'

import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { RemoveSelection } from './product-edit-controls'
import type { CatalogProduct } from '@/types/catalog'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useCatalogGoldPurities } from '@/hooks/use-catalog-endpoint'
import { formatKaratLabel } from '@/lib/products/product-options'
import type { ProductFormValues } from '@/lib/validations/admin-product'

export function ProductGoldOptions({ product }: { product?: CatalogProduct }) {
  const { control, register, setValue, formState: { errors } } = useFormContext<ProductFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'gold_options', keyName: 'formKey' })
  const weightSetup = useWatch({ control, name: 'weight_setup' })
  const options = useWatch({ control, name: 'gold_options' })
  const ranges = weightSetup === 'range'
  const purities = useCatalogGoldPurities()
  const enabledKarats = (purities.data?.data ?? []).filter((item) => item.is_active).map((item) => item.karat)

  function handleAddGoldOption() {
    const fallbackKarat = enabledKarats[0]
    if (!fallbackKarat || purities.error) return
    const nextCarat = ranges
      ? enabledKarats.find((karat) => !options.some((row) => row.karat === karat))
      : fallbackKarat

    if (!nextCarat) return
    append({
      karat: nextCarat,
      weight_grams: ranges ? '1' : '',
      stock: 0,
      ...(ranges ? { max_weight_grams: 1 } : {}),
    })
  }

  return (
    <div className='flex min-w-0 flex-col gap-4'>
      {purities.isLoading && !purities.data && (
        <p className='text-xs text-gray-500'>Loading enabled gold puritiesâ€¦</p>
      )}
      {purities.error && (
        <ApiFeedback
          error
          message={purities.error.message}
          onRetry={() => { void purities.mutate().catch(() => undefined) }}
          isRetrying={purities.isValidating}
        />
      )}
      {!purities.isLoading && !purities.error && enabledKarats.length === 0 && (
        <p role='alert' className='rounded-md border border-border bg-gray-50 px-3 py-2 text-xs text-gray-700'>
          No enabled gold purities found. Configure active gold purities before using gold pricing.
        </p>
      )}

      <fieldset className='flex flex-col gap-2'>
        <legend className='text-sm font-medium text-foreground'>Weight configuration</legend>
        <div className='flex flex-wrap gap-3'>
          {([
            { value: 'exact', label: 'Exact weights' },
            { value: 'range', label: 'Weight ranges' },
          ] as const).map((option) => (
            <label key={option.value} className='flex cursor-pointer items-center gap-2 text-sm'>
              <input
                type='radio'
                name='weight_setup'
                disabled={Boolean(product?.uses_gold_options)}
                checked={weightSetup === option.value}
                onChange={() => {
                  if (fields.length && !window.confirm('Changing the weight setup will remove the entered options and stock. Continue?')) return
                  setValue('weight_setup', option.value, { shouldDirty: true })
                  setValue('gold_options', [], { shouldDirty: true })
                }}
                className='size-4 accent-primary'
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        {product?.uses_gold_options && (
          <p className='text-xs text-gray-600'>The weight setup stays fixed to preserve saved stock and option IDs.</p>
        )}
      </fieldset>

      <p className='text-xs leading-5 text-gray-600'>
        {ranges
          ? 'Add one range per enabled karat (minimum 1 g). Piece stock is shared across every weight, size and colour for that karat.'
          : 'Add exact-weight options (up to 3 decimal places). Multiple weights per karat are supported.'}
      </p>

      {fields.map((row, index) => {
        const current = options[index]?.karat
        const selectKarats = current && !enabledKarats.includes(current)
          ? [current, ...enabledKarats]
          : enabledKarats

        return (
          <div key={row.formKey} className='flex min-w-0 flex-col gap-3 rounded-md border border-border p-3'>
            <div className='flex items-center justify-between gap-2'>
              <span className='text-sm font-medium'>Option {index + 1}</span>
              <RemoveSelection
                label={`option ${index + 1}`}
                savedStock={row.id ? product?.gold_options?.find((item) => item.id === row.id)?.stock : undefined}
                onRemove={() => remove(index)}
              />
            </div>
            <Controller control={control} name={`gold_options.${index}.karat`} render={({ field }) => (
              <Field>
                <FieldLabel htmlFor={`gold-karat-${index}`}>Karat</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange} disabled={Boolean(row.id)}>
                  <SelectTrigger id={`gold-karat-${index}`} ref={field.ref} size='md' className='w-full rounded-md'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {selectKarats.map((karat) => (
                      <SelectItem key={karat} value={karat} disabled={!enabledKarats.includes(karat)}>
                        {formatKaratLabel(karat)}{enabledKarats.includes(karat) ? '' : ' (unavailable)'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError>{errors.gold_options?.[index]?.karat?.message}</FieldError>
              </Field>
            )} />
            <Field>
              <FieldLabel htmlFor={`gold-weight-${index}`}>{ranges ? 'Maximum weight (g)' : 'Weight (g)'}</FieldLabel>
              {ranges ? (
                <Input
                  id={`gold-weight-${index}`}
                  type='number'
                  min={1}
                  max={999999999}
                  step={1}
                  {...register(`gold_options.${index}.max_weight_grams`, { valueAsNumber: true })}
                  className='rounded-md'
                  aria-invalid={Boolean(errors.gold_options?.[index]?.max_weight_grams)}
                />
              ) : (
                <Input
                  id={`gold-weight-${index}`}
                  inputMode='decimal'
                  readOnly={Boolean(row.id)}
                  {...register(`gold_options.${index}.weight_grams`)}
                  className='rounded-md'
                  aria-invalid={Boolean(errors.gold_options?.[index]?.weight_grams)}
                />
              )}
              <FieldError>
                {ranges ? errors.gold_options?.[index]?.max_weight_grams?.message : errors.gold_options?.[index]?.weight_grams?.message}
              </FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor={`gold-stock-${index}`}>Pieces in stock</FieldLabel>
              <Input
                id={`gold-stock-${index}`}
                readOnly={Boolean(product)}
                type='number'
                min={0}
                step={1}
                {...register(`gold_options.${index}.stock`, { valueAsNumber: true })}
                className='rounded-md'
                aria-invalid={Boolean(errors.gold_options?.[index]?.stock)}
              />
              <FieldError>{errors.gold_options?.[index]?.stock?.message}</FieldError>
            </Field>
          </div>
        )
      })}

      <FieldError>{errors.gold_options?.message || errors.gold_options?.root?.message}</FieldError>
      <Button
        type='button'
        variant='outline'
        disabled={!!purities.error || enabledKarats.length === 0 || fields.length >= (ranges ? enabledKarats.length : 100)}
        className='rounded-md'
        onClick={handleAddGoldOption}
      >
        <Plus className='size-4' />
        {ranges ? 'Add karat range' : 'Add gold option'}
      </Button>
    </div>
  )
}
