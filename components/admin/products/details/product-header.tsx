import Link from 'next/link'
import { ArrowLeft, ArrowUpRight, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { CatalogPriceLabel } from '@/components/catalog/price'
import { CopySku } from '../copy-sku'
import { DetailRow, DetailSection, type DetailProps } from './detail-section'

const timestamp = new Intl.DateTimeFormat('en-NG', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos',
})

export function ProductHeader({ product, canEdit }: DetailProps & { canEdit: boolean }) {
  const path = '/admin/products/' + encodeURIComponent(product.id)

  return (
    <header className='flex min-w-0 flex-col gap-4 border-b border-border pb-5'>
      <Link href='/admin/products' className='flex w-fit items-center gap-2 text-sm text-gray-600 hover:underline'>
        <ArrowLeft className='size-4' aria-hidden />Back to products
      </Link>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <div className='flex min-w-0 flex-col gap-2 wrap-anywhere'>
          <AdminPageHeader title={product.name} />
          <div className='flex flex-wrap items-center gap-2 text-sm'>
            <StatusBadge status={product.status} />
            {product.sku ? (
              <>
                <span className='select-all'>SKU {product.sku}</span>
                <CopySku sku={product.sku} />
              </>
            ) : 'SKU not assigned'}
          </div>
        </div>
        <div className='flex flex-wrap gap-3'>
          {product.storefront_visible && (
            <Button asChild variant='outline'>
              <Link href={'/products/' + encodeURIComponent(product.slug)} target='_blank' rel='noopener noreferrer'>
                View on storefront<ArrowUpRight aria-hidden />
                <span className='sr-only'>Opens in a new tab</span>
              </Link>
            </Button>
          )}
          {canEdit && (
            <Button asChild>
              <Link href={path + '/edit'}><Pencil aria-hidden />Edit product</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}

export function ProductSummary({ product }: DetailProps) {
  return (
    <DetailSection title='Product summary'>
      <p className='text-xl font-semibold'>
        <CatalogPriceLabel price={product.display_price} starting={product.pricing_type === 'starting_from'} />
      </p>
      <dl>
        <DetailRow label='Category'>{product.category?.name || 'Unassigned'}</DetailRow>
        <DetailRow label='Product type'>{product.product_type || 'Unspecified'}</DetailRow>
        <DetailRow label='Audience'>{product.audiences?.join(', ') || 'Unspecified'}</DetailRow>
        <DetailRow label='Label'>{product.label?.replaceAll('_', ' ') || 'None'}</DetailRow>
        <DetailRow label='Slug'>{product.slug}</DetailRow>
        <DetailRow label='Created (WAT)'>{timestamp.format(new Date(product.created_at))}</DetailRow>
        <DetailRow label='Updated (WAT)'>{timestamp.format(new Date(product.updated_at))}</DetailRow>
      </dl>
    </DetailSection>
  )
}
