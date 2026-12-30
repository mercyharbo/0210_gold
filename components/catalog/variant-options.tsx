'use client'

import { Button } from '@/components/ui/button'
import { useStoreProduct } from '@/stores/hooks/use-store-product'
import type { CatalogProduct } from '@/types/catalog'

export function VariantOptions({ product }: { product: CatalogProduct }) {
  const { productId, size, color, select } = useStoreProduct()
  const rows = product.variants ?? []
  const current = productId === product.id
  const selectedColor = current ? color : null
  const selectedSize = current ? size : null

  return (
    <div className='flex flex-col gap-5 border-t border-gray-200 pt-6'>
      {(['color', 'size'] as const).map(key => {
        const values = [...new Set(rows.flatMap(row => row[key] ? [row[key]] : []))]
        if (!values.length) return null
        const isColor = key === 'color'

        return (
          <fieldset key={key} className='flex min-w-0 flex-col gap-3'>
            <legend className='pb-3 text-sm font-medium'>{isColor ? 'Color' : 'Size'}</legend>
            <div className='flex flex-wrap gap-2'>
              {values.map(value => {
                const matches = rows.filter(row => row[key] === value && row.available)
                const available = matches.some(row => isColor || !selectedColor || row.color === selectedColor)
                const label = isColor ? value[0].toUpperCase() + value.slice(1)
                  : value === 'one size' ? 'One size' : value.toUpperCase()

                return (
                  <Button
                    key={value}
                    type='button'
                    variant='outline'
                    disabled={!available}
                    aria-pressed={(isColor ? selectedColor : selectedSize) === value}
                    onClick={() => {
                      const keepSize = matches.some(row => row.size === selectedSize)
                      select({
                        productId: product.id,
                        color: isColor ? value : selectedColor,
                        size: isColor ? (keepSize ? selectedSize : null) : value,
                      })
                    }}
                    className='h-11 min-w-12 rounded-none border-gray-300 px-4 aria-pressed:bg-secondary aria-pressed:text-primary-foreground'
                  >
                    {label}{!available && ' · Unavailable'}
                  </Button>
                )
              })}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}
