import type { ReactNode } from 'react'
import { productSummary } from '@/lib/catalog/product-information'
import type { CatalogProduct } from '@/types/catalog'
import { ProductHighlights } from './product-highlights'

type IntroProps = {
  product: Pick<CatalogProduct, 'label' | 'name' | 'description' | 'short_description' | 'key_highlights'>
  price: ReactNode
  pending?: boolean
  feedback?: ReactNode
}

export function ProductIntro({ product, price, pending, feedback }: IntroProps) {
  const summary = productSummary(product)

  return (
    <div className='flex min-w-0 flex-col gap-4 wrap-anywhere'>
      {product.label && <p className='text-xs font-medium capitalize text-primary'>{product.label}</p>}
      <h1 className='text-[28px] leading-tight font-medium md:text-[34px]'>{product.name}</h1>
      <div aria-live='polite' aria-busy={pending} className='flex flex-col gap-2'>
        <p className='text-xl'>{price}</p>
      </div>
      {feedback}
      {summary && <p className='whitespace-pre-line text-sm leading-7'>{summary}</p>}
      <ProductHighlights highlights={product.key_highlights} />
    </div>
  )
}

export function ProductDetailLayout({ gallery, children }: { gallery: ReactNode, children: ReactNode }) {
  return (
    <div className='grid min-w-0 gap-8 lg:grid-cols-2 lg:items-start lg:gap-16'>
      {gallery}
      <div className='flex min-w-0 flex-col gap-7 lg:sticky lg:top-28'>
        {children}
      </div>
    </div>
  )
}
