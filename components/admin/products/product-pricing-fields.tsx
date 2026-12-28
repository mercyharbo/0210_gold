'use client'

import { useState } from 'react'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { ProductOptionalFields } from './product-settings-fields'
import { useFormContext, useWatch } from 'react-hook-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldError, FieldGroup } from '@/components/ui/field'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import { productFormValues } from '@/lib/products/product-form-values'
import { canConvertToVariants } from '@/lib/products/product-edit'
import type { CatalogProduct } from '@/types/catalog'
import { ProductInput } from './product-input'
import { ProductGoldSettings } from './product-gold-settings'
import { ProductGoldOptions } from './product-gold-options'
import { ProductVariants } from './product-variants'

type PricingMode = 'fixed' | 'gold' | 'variants'

export function ProductPricingFields({ product }: { product?: CatalogProduct }) {
  const hasStock = Boolean(product?.stock)
  const savedVariants = Boolean(product?.variant_revision || product?.variants?.length)
  const lockedGoldOptions = product?.uses_gold_options && product.status !== 'draft'
  const lockedVariants = product && !savedVariants && !canConvertToVariants(product)
  const [pending, setPending] = useState<PricingMode | null>(null)
  const { control, setValue, getValues, clearErrors, formState: { errors } } = useFormContext<ProductFormValues>()
  const goldPricing = useWatch({ control, name: 'is_gold_karat_priced' })
  const usesVariants = useWatch({ control, name: 'uses_variants' })
  const usesGoldOptions = useWatch({ control, name: 'uses_gold_options' })
  const presentation = useWatch({ control, name: 'pricing_type' })
  const currentMode: PricingMode = usesVariants ? 'variants' : goldPricing ? 'gold' : 'fixed'

  function selectMode(mode: PricingMode) {
    if (mode === currentMode && getValues('pricing_type') && (mode !== 'gold' || getValues('uses_gold_options'))) return
    const values = getValues()
    if (values.variants.length || values.gold_options.length || values.price || values.stock ||
        values.gold_weight_grams || values.gold_karats.length || (product && mode !== currentMode) ||
        (mode === 'variants' && (values.sizes.length || values.colors.length))) {
      setPending(mode)
      return
    }
    applyMode(mode)
  }

  function applyMode(mode: PricingMode) {
    setPending(null)
    clearErrors(['variants', 'price', 'pricing_type', 'gold_options', 'gold_weight_grams', 'stock'])
    const returningToGold = mode === 'gold' && product?.uses_gold_options
    const returningToFixed = mode === 'fixed' && product && !product.is_gold_karat_priced
    if (product && product.pricing_type !== 'price_on_request' && (returningToGold || returningToFixed)) {
      const saved = productFormValues(product)
      const keys = [
        'pricing_type', 'uses_variants', 'variants', 'price', 'stock', 'is_gold_karat_priced',
        'uses_gold_options', 'gold_options', 'weight_setup', 'gold_weight_grams', 'gold_karats',
        'retail_addition_fixed', 'retail_addition_per_gram', 'retail_addition_percent',
        'making_charge', 'show_gold_breakdown', 'sizes', 'colors',
      ] as const
      for (const key of keys) setValue(key, saved[key], { shouldDirty: true })
      return
    }
    setValue('pricing_type', 'fixed', { shouldDirty: true })
    setValue('stock', 0)
    setValue('gold_weight_grams', '')
    setValue('gold_karats', [])
    setValue('retail_addition_fixed', '0')
    setValue('retail_addition_per_gram', '0')
    setValue('retail_addition_percent', '0')
    setValue('show_gold_breakdown', false)
    if (mode === 'fixed') {
      setValue('uses_variants', false, { shouldDirty: true })
      setValue('is_gold_karat_priced', false, { shouldDirty: true })
      setValue('uses_gold_options', false, { shouldDirty: true })
      setValue('gold_options', [], { shouldDirty: true })
      setValue('variants', [], { shouldDirty: true })
      setValue('making_charge', '0', { shouldDirty: true })
    } else if (mode === 'gold') {
      setValue('uses_variants', false, { shouldDirty: true })
      setValue('is_gold_karat_priced', true, { shouldDirty: true })
      setValue('uses_gold_options', true, { shouldDirty: true })
      setValue('variants', [], { shouldDirty: true })
      setValue('price', '', { shouldDirty: true })
      setValue('making_charge', '0', { shouldDirty: true })
    } else {
      setValue('sizes', [])
      setValue('colors', [])
      setValue('uses_variants', true, { shouldDirty: true })
      setValue('is_gold_karat_priced', false, { shouldDirty: true })
      setValue('uses_gold_options', false, { shouldDirty: true })
      setValue('gold_options', [], { shouldDirty: true })
      setValue('price', '', { shouldDirty: true })
      setValue('status', 'draft', { shouldDirty: true })
    }
  }

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Pricing and inventory</h2></CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-5'>
          <fieldset id='pricing-method' tabIndex={-1} className='flex flex-col gap-2.5'>
            <legend className='text-sm font-medium text-foreground'>Pricing method</legend>
            {([
              {
                value: 'fixed' as const,
                title: 'Fixed price',
                description: 'Set one selling price for this product.',
                disabled: lockedGoldOptions || savedVariants || (hasStock && currentMode !== 'fixed'),
              },
              {
                value: 'gold' as const,
                title: 'Gold pricing',
                description: 'Configure enabled karats and weights using approved gold rates.',
                disabled: savedVariants || (hasStock && !usesGoldOptions),
              },
              {
                value: 'variants' as const,
                title: 'Product variants',
                description: 'Configure individual prices and inventory for sizes or colours.',
                disabled: lockedVariants || (hasStock && !savedVariants),
              },
            ]).map((option) => (
              <label key={option.value} className={`flex items-start gap-2.5 rounded-md border border-border p-3 text-sm ${option.disabled ? 'opacity-60' : 'cursor-pointer'}`}>
                <input
                  type='radio'
                  name='pricing_mode'
                  checked={Boolean(presentation) && currentMode === option.value && (!goldPricing || usesGoldOptions)}
                  disabled={option.disabled}
                  onChange={() => selectMode(option.value)}
                  className='size-4 accent-primary'
                />
                <span className='flex flex-col gap-0.5'>
                  <span className='font-medium text-foreground'>{option.title}</span>
                  <span className='text-xs text-gray-600'>{option.description}</span>
                </span>
              </label>
            ))}
            <FieldError>{errors.pricing_type?.message || errors.uses_gold_options?.message || errors.uses_variants?.message}</FieldError>
          </fieldset>

          {hasStock && (
            <p className='text-xs text-gray-600'>Changing the stock setup requires zero recorded pieces.</p>
          )}
          {lockedVariants && (
            <p className='text-xs text-gray-600'>To add variants, first save the product as a fixed-price draft.</p>
          )}
          {lockedGoldOptions && (
            <p className='text-xs text-gray-600'>Save a draft before switching away from gold options.</p>
          )}
          <ConfirmDialog
            isOpen={pending !== null}
            title='Change pricing method?'
            description={product
              ? 'This replaces your pricing setup. Returning to the saved method restores its original values. Variants replace shared sizes and colours.'
              : 'This clears the current price, weight options and stock. Switching to variants also clears shared sizes and colours.'}
            confirmText='Change method'
            onOpenChange={(open) => { if (!open) setPending(null) }}
            onConfirm={() => { if (pending) applyMode(pending) }}
          />

          {currentMode !== 'variants' && <ProductOptionalFields />}
          {currentMode === 'fixed' && (
            <ProductInput name='price' label='Selling price (₦)' placeholder='250000' />
          )}

          {currentMode === 'gold' && usesGoldOptions && (
            <ProductGoldOptions product={product} />
          )}

          {currentMode === 'gold' && <ProductGoldSettings legacy={!usesGoldOptions} />}
          {currentMode === 'variants' && (
            <ProductVariants product={product} />
          )}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
