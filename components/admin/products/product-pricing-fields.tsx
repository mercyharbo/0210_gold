'use client'

import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { rangeFormOptions, type ProductFormValues } from '@/lib/validations/admin-product'
import { productKaratOptions } from '@/lib/products/product-options'
import { ProductInput, ProductSelect } from './product-input'
import { ProductOptions } from './product-options'
import { ProductGoldOptions } from './product-gold-options'
import { Switch } from '@/components/ui/switch'

export function ProductPricingFields({ lockedGoldOptions = false, lockedRanges = false }: { lockedGoldOptions?: boolean; lockedRanges?: boolean }) {
  const { control, setValue, getValues, formState: { errors } } = useFormContext<ProductFormValues>()
  const goldPricing = useWatch({ control, name: 'is_gold_karat_priced' })
  const weightOptions = useWatch({ control, name: 'uses_gold_options' })
  const weightSetup = useWatch({ control, name: 'weight_setup' })
  const variants = useWatch({ control, name: 'variants' })
  const showBreakdown = useWatch({ control, name: 'show_gold_breakdown' })
  const calculationMethod = !goldPricing ? 'fixed' : !weightOptions ? 'gold' : weightSetup === 'range' ? 'gold_options' : 'gold_exact'
  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'><CardTitle><h2 className='font-sans text-base font-semibold'>Pricing</h2></CardTitle></CardHeader>
      <CardContent>
        <FieldGroup className='gap-5'>
          <Controller name='is_gold_karat_priced' control={control} render={({ field }) => (
            <Field>
              <FieldLabel htmlFor='pricing-method'>Calculation method</FieldLabel>
              <Select value={calculationMethod} onValueChange={(value) => {
                field.onChange(value !== 'fixed')
                setValue('uses_gold_options', value === 'gold_options' || value === 'gold_exact', { shouldDirty: true })
                if (value === 'gold_options' && weightSetup !== 'range') {
                  setValue('gold_options', rangeFormOptions(getValues('gold_options')), { shouldDirty: true })
                }
                if (value === 'gold_options') setValue('weight_setup', 'range', { shouldDirty: true })
                if (value === 'fixed') {
                  setValue('pricing_type', 'fixed', { shouldDirty: true })
                  setValue('making_charge', '0', { shouldDirty: true })
                  setValue('retail_addition_fixed', '0', { shouldDirty: true })
                  setValue('retail_addition_per_gram', '0', { shouldDirty: true })
                  setValue('retail_addition_percent', '0', { shouldDirty: true })
                  setValue('show_gold_breakdown', false, { shouldDirty: true })
                  setValue('gold_karats', [], { shouldDirty: true })
                  setValue('gold_weight_grams', '', { shouldDirty: true })
                  if (goldPricing) {
                    setValue('price', '', { shouldDirty: true })
                    setValue('stock', 0, { shouldDirty: true })
                  }
                }
              }}>
                <SelectTrigger id='pricing-method' ref={field.ref} size='md' className='w-full rounded-md'><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value='fixed' disabled={lockedGoldOptions}>Configured price</SelectItem>
                    <SelectItem value='gold_options' disabled={!!variants?.length}>Gold by carat and weight range</SelectItem>
                    {weightOptions && weightSetup === 'exact' && !lockedRanges && <SelectItem value='gold_exact'>Existing exact-weight options</SelectItem>}
                    {goldPricing && !weightOptions && <SelectItem value='gold'>Legacy fixed gold weight</SelectItem>}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldError>{errors.uses_gold_options?.message}</FieldError>
              {lockedGoldOptions && <p className='text-xs'>Save this product as a draft first to switch to a configured price. Pending order holds must clear before changing the method.</p>}
            </Field>
          )} />
          {!goldPricing && !variants?.length && <ProductInput name='price' label='Price (NGN)' />}
          {!weightOptions && <ProductInput name='gold_weight_grams' label={goldPricing ? 'Gold weight (grams)' : 'Weight (grams, optional)'} />}
          {goldPricing && !weightOptions && <ProductInput name='making_charge' label='Making charge (NGN)' />}
          {weightOptions ? <ProductGoldOptions /> : !variants?.length && <ProductOptions name='gold_karats' label='Karats' options={productKaratOptions} />}
          {goldPricing && (
            <>
              <ProductInput name='retail_addition_fixed' label='Fixed retail addition (NGN)' />
              <ProductInput name='retail_addition_per_gram' label='Retail addition per gram (NGN)' />
              <ProductInput name='retail_addition_percent' label='Retail addition percentage (%)' />
              <div className='flex items-center justify-between gap-3'>
                <FieldLabel htmlFor='show-gold-breakdown'>Show gold price breakdown</FieldLabel>
                <Switch id='show-gold-breakdown' checked={showBreakdown} onCheckedChange={(checked) => setValue('show_gold_breakdown', checked, { shouldDirty: true })} />
              </div>
            </>
          )}
          {!weightOptions && !variants?.length && <ProductSelect name='pricing_type' label='Price presentation' placeholder='Choose price presentation' options={[
            { value: 'fixed', label: 'Exact price' },
            ...(goldPricing ? [{ value: 'starting_from', label: 'Starting from' }] : []),
          ]} />}
          {!!variants?.length && <p className='text-xs'>Price and presentation are calculated from variant prices.</p>}
          {weightOptions && <p className='text-xs'>Price presentation is calculated automatically from the available weights.</p>}
          {goldPricing && <p className='text-xs'>Prices use shared supplier rates. {weightOptions ? 'Weight × the selected carat rate, with no additional charge.' : 'Legacy weight × carat rate + existing making charge.'} Configure rates in Settings before publishing.</p>}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
