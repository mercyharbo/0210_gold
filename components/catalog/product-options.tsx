'use client'

import { Button } from '@/components/ui/button'
import { useStoreProduct } from '@/stores/hooks/use-store-product'
import type { CatalogProduct } from '@/types/catalog'
import { goldAvailable } from '@/lib/catalog/product-selection'
import { formatKaratLabel } from '@/lib/products/product-options'
import { VariantOptions } from './variant-options'
import { ProductWeightRange } from './product-weight-range'

export function ProductOptions({ product }: { product: CatalogProduct }) {
  const { productId, size, color, karat, goldOptionId, select } = useStoreProduct()
  if (product.variant_revision || product.variants?.length) return <VariantOptions product={product} />

  const isCurrentProduct = productId === product.id
  const range = product.gold_options?.find(option => isCurrentProduct && option.id === goldOptionId && option.max_weight_grams != null)
  const optionGroups = [
    { label: 'Color', key: 'color', values: product.colors ?? [], selected: color },
    { label: 'Size', key: 'size', values: product.sizes ?? [], selected: size },
    { label: 'Karat', key: 'karat', values: product.gold_karats ?? [], selected: karat },
  ] as const

  if (!optionGroups.some((group) => group.values.length)) {
    return null
  }

  return (
    <div className='flex flex-col gap-5 border-t border-gray-200 pt-6'>
      {optionGroups.map((group) => group.values.length > 0 && (
        <fieldset key={group.key} className='flex min-w-0 flex-col gap-3'>
          <legend className='pb-3 text-sm font-medium'>{group.label}</legend>

          <div className='flex flex-wrap gap-2'>
            {group.values.map((value) => {
              const isSelected = isCurrentProduct && group.selected === value

              const unavailable = group.key === 'karat' && product.uses_gold_options &&
                !product.gold_options?.some(row => row.karat === value && goldAvailable(product, row))

              return (
                <Button
                  key={value}
                  type='button'
                  variant='outline'
                  disabled={unavailable}
                  aria-pressed={isSelected}
                  onClick={() => {
                    const range = product.gold_options?.find(option => option.karat === value && option.max_weight_grams != null)
                    select({ productId: product.id, [group.key]: value, ...(group.key === 'karat' ? { goldOptionId: range?.id ?? null, weight: '1' } : {}) })
                  }}
                  className='h-11 min-w-12 rounded-none border-gray-300 px-4 capitalize
                    hover:border-foreground hover:bg-gray-50 aria-pressed:border-foreground
                    aria-pressed:bg-secondary aria-pressed:text-primary-foreground'
                >
                  {group.key === 'karat' ? formatKaratLabel(value) : value}{unavailable && ' · Unavailable'}
                </Button>
              )
            })}
          </div>
        </fieldset>
      ))}
      {range?.max_weight_grams != null ? (
        <ProductWeightRange maximum={range.max_weight_grams} unavailable={!goldAvailable(product, range)} />
      ) : product.uses_gold_options && (
        <fieldset className='flex flex-col gap-3'>
          <legend className='pb-3 text-sm font-medium'>Weight</legend>
          {!karat && <p className='text-sm'>Select a karat to see available weights.</p>}
          <div className='flex flex-wrap gap-2'>
            {product.gold_options?.filter((option) => option.karat === karat).map((option) => (
              <Button
                key={option.id} type='button' variant='outline' disabled={!goldAvailable(product, option)}
                aria-pressed={isCurrentProduct && goldOptionId === option.id}
                onClick={() => select({ productId: product.id, goldOptionId: option.id })}
                className='h-11 rounded-none aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground'
              >
                {option.weight_grams} g{!goldAvailable(product, option) ? ' · Sold out' : ''}
              </Button>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  )
}
