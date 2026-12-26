'use client'

import { namedSizeOptions, productColorOptions } from '@/lib/products/product-options'
import { ProductOptions } from './product-options'

const sizes = [...namedSizeOptions, ...Array.from({ length: 198 }, (_, i) => String(1 + i / 2))]

export function ProductOptionalFields() {
  return (
    <div className='grid gap-5 sm:grid-cols-2'>
      <ProductOptions name='sizes' label='Sizes' options={sizes} />
      <ProductOptions name='colors' label='Colours' options={productColorOptions} />
    </div>
  )
}
