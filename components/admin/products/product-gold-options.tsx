'use client'

import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ProductFormValues } from '@/lib/validations/admin-product'

export function ProductGoldOptions() {
  const { control, register, formState: { errors } } = useFormContext<ProductFormValues>()
  const { fields, append, remove } = useFieldArray({ control, name: 'gold_options', keyName: 'formKey' })
  const ranges = useWatch({ control, name: 'weight_setup' }) === 'range'

  function handleAddGoldOption() {
    const nextCarat = (['18k', '22k', '24k'] as const).find((karat) => !fields.some((row) => row.karat === karat))
    append({
      karat: ranges ? nextCarat ?? '18k' : '18k',
      weight_grams: ranges ? '1' : '',
      stock: 0,
      ...(ranges ? { max_weight_grams: 1 } : {}),
    })
  }

  return (
    <div className='flex min-w-0 flex-col gap-4'>
      <p className='text-xs leading-5'>
        {ranges ? 'Add one range per carat. Customers choose whole grams from 1 to your maximum. Pieces in stock are shared across every weight, size and color for this carat. Conversion starts at zero pieces: enter the confirmed shared stock before saving.' : 'These are existing exact-weight options. Choose the range calculation method above to convert, then enter shared piece stock explicitly. Active order holds must clear first.'}
      </p>
      {fields.map((row, index) => (
        <div key={row.formKey} className='flex min-w-0 flex-col gap-3 rounded-md border border-border p-3'>
          <div className='flex items-center justify-between gap-2'>
            <span className='text-sm font-medium'>Option {index + 1}</span>
            <Button
              type='button'
              variant='ghost'
              size='icon-sm'
              aria-label={`Remove option ${index + 1}`}
              onClick={() => remove(index)}
            >
              <Trash2 className='size-4' />
            </Button>
          </div>
          <Controller control={control} name={`gold_options.${index}.karat`} render={({ field }) => (
            <Field>
              <FieldLabel htmlFor={`gold-karat-${index}`}>Carat</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange} disabled={Boolean(row.id)}>
                <SelectTrigger id={`gold-karat-${index}`} ref={field.ref} size='md' className='w-full rounded-md'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(['18k', '22k', '24k'] as const).map((karat) => <SelectItem key={karat} value={karat}>{karat}</SelectItem>)}
                </SelectContent>
              </Select>
              <FieldError>{errors.gold_options?.[index]?.karat?.message}</FieldError>
            </Field>
          )} />
          <Field>
            <FieldLabel htmlFor={`gold-weight-${index}`}>{ranges ? 'Maximum weight (grams)' : 'Weight (grams)'}</FieldLabel>
            {ranges ? <Input
              id={`gold-weight-${index}`}
              type='number'
              min={1}
              max={999999999}
              step={1}
              {...register(`gold_options.${index}.max_weight_grams`, { valueAsNumber: true })}
              className='rounded-md'
              aria-invalid={Boolean(errors.gold_options?.[index]?.max_weight_grams)}
            /> : <Input
              id={`gold-weight-${index}`}
              inputMode='decimal'
              readOnly={Boolean(row.id)}
              {...register(`gold_options.${index}.weight_grams`)}
              className='rounded-md'
              aria-invalid={Boolean(errors.gold_options?.[index]?.weight_grams)}
            />}
            <FieldError>{ranges ? errors.gold_options?.[index]?.max_weight_grams?.message : errors.gold_options?.[index]?.weight_grams?.message}</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor={`gold-stock-${index}`}>Pieces in stock</FieldLabel>
            <Input
              id={`gold-stock-${index}`}
              type='number'
              min={0}
              step={1}
              {...register(`gold_options.${index}.stock`, { valueAsNumber: true })}
              className='rounded-md'
              aria-invalid={Boolean(errors.gold_options?.[index]?.stock)}
            />
            <FieldError>{errors.gold_options?.[index]?.stock?.message}</FieldError>
            <p className='text-xs'>Include pieces held for unpaid orders; the backend subtracts those holds for customers.</p>
          </Field>
          {row.id && <p className='text-xs'>{ranges ? 'Active holds must clear before changing the maximum. To change a saved carat, remove this range and add another.' : 'To change a saved carat or weight, remove this option and add another. Active holds must clear first.'}</p>}
        </div>
      ))}
      <FieldError>{errors.gold_options?.message || errors.gold_options?.root?.message}</FieldError>
      <Button
        type='button'
        variant='outline'
        disabled={fields.length >= (ranges ? 3 : 100)}
        className='rounded-md'
        onClick={handleAddGoldOption}
      >
        <Plus className='size-4' />{ranges ? 'Add carat range' : 'Add weight option'}
      </Button>
    </div>
  )
}
