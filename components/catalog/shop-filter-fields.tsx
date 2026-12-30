import { Controller, type UseFormReturn } from 'react-hook-form'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ShopOptionSelect } from './shop-option-select'
import { Switch } from '@/components/ui/switch'
import { useCatalogGoldPurities } from '@/hooks/use-catalog-endpoint'
import { shopPricePattern, type BrowseQuery } from '@/lib/catalog/browse-query'
import { isSupportedSize, productColorOptions, productSizeOptions } from '@/lib/products/product-options'
import type { CollectionOptions } from '@/lib/catalog/collection'

export function ShopFilterFields({ form, options }: {
  form: UseFormReturn<BrowseQuery>
  options?: CollectionOptions
}) {
  const purities = useCatalogGoldPurities(!options)
  const karats = (purities.data?.data ?? []).filter((row) => row.is_active).map((row) => row.karat)
  const errors = form.formState.errors

  return (
    <>
      <Controller
        control={form.control}
        name='in_stock'
        render={({ field }) => (
          <div className='flex items-center justify-between gap-3'>
            <FieldLabel htmlFor='shop-stock'>Available to buy only</FieldLabel>
            <Switch
              id='shop-stock'
              checked={field.value === 'true'}
              onCheckedChange={(checked) => field.onChange(checked ? 'true' : '')}
            />
          </div>
        )}
      />

      <fieldset className='flex min-w-0 flex-col gap-2'>
        <legend className='pb-2 text-sm font-medium'>Price (₦)</legend>
        <div className='grid grid-cols-2 gap-3'>
          {(['min_price', 'max_price'] as const).map((name) => (
            <Field key={name}>
              <FieldLabel htmlFor={name}>{name === 'min_price' ? 'Minimum' : 'Maximum'}</FieldLabel>
              <Input
                id={name}
                inputMode='numeric'
                className='h-11 rounded-none'
                aria-invalid={!!errors[name]}
                aria-describedby={name + '-error'}
                {...form.register(name, {
                  pattern: { value: shopPricePattern, message: 'Enter a whole naira amount up to 14 digits.' },
                  deps: name === 'min_price' ? ['max_price'] : undefined,
                  validate: (value, values) => name !== 'max_price' || !value || !values.min_price ||
                    Number(value) >= Number(values.min_price) || 'Maximum must be at least the minimum.',
                })}
              />
              <FieldError id={name + '-error'}>{errors[name]?.message}</FieldError>
            </Field>
          ))}
        </div>
        <p className='text-xs text-gray-700'>
          Filters and sorting use each product’s starting price. Your chosen options may cost more.
        </p>
      </fieldset>

      <ShopOptionSelect
        control={form.control}
        name='gold_karat'
        label='Gold karat'
        all='All karats'
        values={options?.gold_karats ?? karats}
      />
      {purities.error && (
        <ApiFeedback
          error
          message={purities.error.message}
          onRetry={() => { void purities.mutate() }}
          isRetrying={purities.isValidating}
        />
      )}
      <ShopOptionSelect
        control={form.control}
        name='color'
        label='Colour'
        all='All colours'
        values={options?.colors ?? productColorOptions}
      />
      {options ? (
        <ShopOptionSelect
          control={form.control}
          name='size'
          label='Size'
          all='All sizes'
          values={options.sizes}
        />
      ) : (
        <Field>
          <FieldLabel htmlFor='shop-size'>Size</FieldLabel>
          <Input
            id='shop-size'
            list='shop-sizes'
            placeholder='One size, XS–XXL or 7.5'
            className='h-11 rounded-none'
            aria-invalid={!!errors.size}
            aria-describedby='shop-size-error'
            {...form.register('size', {
              setValueAs: (value: string) => value?.trim().toLowerCase(),
              validate: (value) => !value || isSupportedSize(value) || 'Choose a listed size or enter 1–99.5 in half sizes.',
            })}
          />
          <datalist id='shop-sizes'>
            {productSizeOptions.map((size) => <option key={size} value={size} />)}
          </datalist>
          <FieldError id='shop-size-error'>{errors.size?.message}</FieldError>
        </Field>
      )}
    </>
  )
}
