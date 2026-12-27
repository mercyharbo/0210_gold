import Link from 'next/link'
import { ArrowLeft, ArrowUpRight, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { CopySku } from '../copy-sku'
import { DetailRow, DetailSection, type DetailProps } from './detail-section'

const timestamp = new Intl.DateTimeFormat('en-NG', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos',
})

export function ProductHeader({ product }: DetailProps) {
  return (
    <header className='flex flex-wrap items-center justify-between gap-3 text-sm'>
      <Link href='/admin/products' className='flex items-center gap-2 text-gray-600 hover:underline'>
        <ArrowLeft className='size-4' aria-hidden />
        Back to products
      </Link>
      <div className='flex min-w-0 flex-wrap items-center gap-2 wrap-anywhere'>
        <StatusBadge status={product.status} />
        {product.sku ? (
          <>
            <span className='select-all'>SKU {product.sku}</span>
            <CopySku sku={product.sku} />
          </>
        ) : 'SKU not assigned'}
      </div>
    </header>
  )
}

export function ProductActions({ product, canEdit }: DetailProps & { canEdit: boolean }) {
  if (!canEdit && !product.storefront_visible) return null

  return (
    <div className='flex flex-wrap gap-3'>
      {canEdit && (
        <Button asChild className='h-11 grow'>
          <Link href={'/admin/products/' + encodeURIComponent(product.id) + '/edit'}>
            <Pencil aria-hidden />Edit product
          </Link>
        </Button>
      )}
      {product.storefront_visible && (
        <Button asChild variant='outline' className='h-11 grow'>
          <Link href={'/products/' + encodeURIComponent(product.slug)} target='_blank' rel='noopener noreferrer'>
            View on storefront<ArrowUpRight aria-hidden />
            <span className='sr-only'>Opens in a new tab</span>
          </Link>
        </Button>
      )}
    </div>
  )
}

export function ProductSummary({ product }: DetailProps) {
  return (
    <DetailSection title='Catalogue information'>
      <dl>
        <DetailRow label='Category'>{product.category?.name || 'Unassigned'}</DetailRow>
        <DetailRow label='Product type'>{product.product_type || 'Unspecified'}</DetailRow>
        <DetailRow label='Audience'>{product.audiences?.join(', ') || 'Unspecified'}</DetailRow>
        <DetailRow label='Slug'>{product.slug}</DetailRow>
        <DetailRow label='Created (WAT)'>{timestamp.format(new Date(product.created_at))}</DetailRow>
        <DetailRow label='Updated (WAT)'>{timestamp.format(new Date(product.updated_at))}</DetailRow>
      </dl>
    </DetailSection>
  )
}
