import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { optionLabel } from '@/lib/admin/inventory'
import { actions, allowedReasons, reasons, stockChange, type AdjustmentFields } from '@/lib/admin/stock-adjustment'
import type { InventoryItem } from '@/types/admin-inventory'
import { quantityColumns } from './inventory-options'

type Props = { product: InventoryItem }

export function StockPreview({ product, values }: Props & { values: AdjustmentFields }) {
  const option = product.options.find(row => row.id === values.option)
  const change = stockChange(product, option, values)
  const target = option ?? product

  return (
    <section className='flex flex-col gap-3 rounded-lg border bg-gray-50 p-4'>
      <h3 className='font-medium'>{option ? 'Selected option' : 'Product stock'}</h3>
      <dl className='grid gap-2' aria-live='polite'>
        {quantityColumns.map(([key, label]) => {
          const before = target[key] ?? 0
          const after = key === 'reserved' || !change ? before : before + change

          return (
            <div key={key} className='flex justify-between gap-3'>
              <dt>{label}</dt>
              <dd className='tabular-nums'>
                {before.toLocaleString('en-NG')}
                {change !== null && <span> → {after.toLocaleString('en-NG')}</span>}
              </dd>
            </div>
          )
        })}
      </dl>
      {option && change !== null && product.physical !== null && (
        <p className='border-t pt-3'>All options combined · {product.physical} → {product.physical + change} pieces</p>
      )}
    </section>
  )
}

export function AdjustmentInputs({ product }: Props) {
  const { control, register, setValue, getValues, formState: { errors } } = useFormContext<AdjustmentFields>()
  const values = useWatch({ control }) as AdjustmentFields
  const option = product.options.find(row => row.id === values.option)
  const other = values.code === 'other'

  return (
    <>
      {!!product.options.length && (
        <Controller
          control={control}
          name='option'
          rules={{ validate: id => product.options.some(row => row.id === id) || 'Select a current option.' }}
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor='adjust-option'>Product option</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id='adjust-option' size='md' className='h-10 w-full' ref={field.ref} aria-invalid={!!errors.option}>
                  <SelectValue placeholder='Select an option' />
                </SelectTrigger>
                <SelectContent>
                  {product.options.map(row => (
                    <SelectItem key={row.id} value={row.id}>
                      {[optionLabel(row), row.sku].filter(Boolean).join(' · ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError>{errors.option?.message}</FieldError>
            </Field>
          )}
        />
      )}
      {option?.max_weight_grams && (
        <p className='text-xs text-gray-600'>All weights in this range share the same piece count.</p>
      )}
      <Controller
        control={control}
        name='action'
        render={({ field }) => (
          <Field>
            <FieldLabel htmlFor='adjust-type'>Adjustment type</FieldLabel>
            <Select value={field.value} onValueChange={value => {
              field.onChange(value)
              setValue('code', '')
            }}>
              <SelectTrigger id='adjust-type' ref={field.ref} size='md' className='h-10 w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(actions).map(([id, label]) => (
                  <SelectItem key={id} value={id}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
      />
      <Field>
        <FieldLabel htmlFor='adjust-count'>Quantity (pieces)</FieldLabel>
        <Input
          id='adjust-count'
          inputMode='numeric'
          className='h-10'
          aria-invalid={!!errors.quantity}
          {...register('quantity', {
            required: 'Enter a quantity.',
            pattern: { value: /^[1-9]\d*$/, message: 'Enter a positive whole number.' },
            validate: () => stockChange(product, option, getValues()) !== null ||
              (values.action === 'decrease' ? 'Only available pieces can be removed.' : 'Check the option and quantity.'),
          })}
        />
        <FieldError>{errors.quantity?.message}</FieldError>
      </Field>
      <Controller
        control={control}
        name='code'
        rules={{ required: 'Select a reason.' }}
        render={({ field }) => (
          <Field>
            <FieldLabel htmlFor='adjust-reason'>Reason</FieldLabel>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id='adjust-reason' ref={field.ref} size='md' className='h-10 w-full' aria-invalid={!!errors.code}>
                <SelectValue placeholder='Select a reason' />
              </SelectTrigger>
              <SelectContent>
                {allowedReasons[values.action].map(code => (
                  <SelectItem key={code} value={code}>{reasons[code]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError>{errors.code?.message}</FieldError>
          </Field>
        )}
      />
      <Field>
        <FieldLabel htmlFor='adjust-notes'>{other ? 'Explanation' : 'Additional notes (optional)'}</FieldLabel>
        <Textarea
          id='adjust-notes'
          maxLength={500}
          aria-invalid={!!errors.notes}
          {...register('notes', { validate: text => !other || !!text.trim() || 'Explain the stock change.' })}
        />
        <p className='text-xs text-gray-600'>Keep notes free of customer and payment details.</p>
        <FieldError>{errors.notes?.message}</FieldError>
      </Field>
      <StockPreview product={product} values={values} />
    </>
  )
}
