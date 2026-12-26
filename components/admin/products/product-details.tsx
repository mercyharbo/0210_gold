'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Package, Pencil } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAdminAccess, useAdminProduct } from '@/hooks/use-admin-endpoint'
import type { CatalogProduct } from '@/types/catalog'
import { CatalogPriceLabel } from '@/components/catalog/price'
import { CopySku } from './copy-sku'
import { ProductAvailability, formatRecordedStock } from './product-availability'
import { productPermissions } from '@/lib/products/admin-list'
import { MarkdownContent } from '@/components/shared/markdown-content'
import { ProductDetailsLoading } from './product-details-loading'

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className='grid gap-1 border-b border-border py-3 sm:grid-cols-[180px_1fr]'><span className='text-sm text-gray-500'>{label}</span><div className='text-sm font-medium'>{value}</div></div>
}

function Money({ value }: { value: string | null | undefined }) {
  if (!value) return <>—</>
  return <>{new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(Number(value))}</>
}

export function ProductDetails({ id }: { id: string }) {
  const product = useAdminProduct(id)
  const access = useAdminAccess()
  const data = product.data?.data
  const canEdit = productPermissions(access.error || access.isValidating || product.isValidating ? undefined : access.data?.data).edit

  if (product.isLoading && !data) return <ProductDetailsLoading />
  if (product.error) return <ApiFeedback error message={product.error.message} onRetry={() => void product.mutate().catch(() => undefined)} isRetrying={product.isValidating} />
  if (!data) return <ApiFeedback message='Product information is unavailable.' onRetry={() => void product.mutate().catch(() => undefined)} isRetrying={product.isValidating} />

  return <ProductDetailsView product={data} canEdit={canEdit} />
}

function ProductDetailsView({ product, canEdit }: { product: CatalogProduct; canEdit: boolean }) {
  return (
    <section className='flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6'>
        <AdminPageHeader title={product.name} description={product.sku ? `SKU ${product.sku}` : 'SKU not assigned'} />
        {canEdit && <Button asChild><Link href={`/admin/products/${encodeURIComponent(product.id)}/edit`}><Pencil className='size-4' />Edit product</Link></Button>}
      </div>
      <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]'>
        <Card className='gap-0 rounded-lg shadow-none'>
          <CardHeader className='border-b border-border'><CardTitle>Gallery</CardTitle></CardHeader>
          <CardContent className='grid grid-cols-2 gap-3 p-5 sm:grid-cols-3'>
            {product.images.length ? product.images.map((image) => (
              <Image key={image.media_id} src={image.url} alt={image.alt} width={300} height={300} className='aspect-square w-full rounded-md border border-border object-cover' />
            )) : <div className='col-span-full flex min-h-48 items-center justify-center rounded-md bg-gray-100'><Package className='size-8 text-gray-400' /></div>}
          </CardContent>
        </Card>
        <Card className='gap-0 rounded-lg shadow-none'>
          <CardHeader className='border-b border-border'><CardTitle>Summary</CardTitle></CardHeader>
          <CardContent className='p-5'>
            <DetailRow label='Status' value={<StatusBadge status={product.status} />} />
            <DetailRow label='SKU' value={product.sku ? <span className='inline-flex items-center gap-2'><span className='select-all break-all'>{product.sku}</span><CopySku sku={product.sku} /></span> : 'Not assigned'} />
            <DetailRow label='Category' value={product.category?.name} />
            <DetailRow label='Product type' value={product.product_type} />
            <DetailRow label='Slug' value={product.slug} />
            <DetailRow label='Audiences' value={product.audiences?.length ? product.audiences.join(', ') : '—'} />
          </CardContent>
        </Card>
      </div>
      <div className='grid gap-6 lg:grid-cols-2'>
        <Card className='gap-0 rounded-lg shadow-none'>
          <CardHeader className='border-b border-border'><CardTitle>Pricing and inventory</CardTitle></CardHeader>
          <CardContent className='p-5'>
            <DetailRow label='Pricing' value={<CatalogPriceLabel price={product.display_price} starting={product.pricing_type === 'starting_from'} />} />
            <DetailRow label='Configured price' value={<Money value={product.price} />} />
            <DetailRow label='Availability' value={<ProductAvailability product={product} />} />
            <DetailRow label='Recorded stock' value={formatRecordedStock(product)} />
          </CardContent>
        </Card>
        <Card className='gap-0 rounded-lg shadow-none'>
          <CardHeader className='border-b border-border'><CardTitle>Descriptions</CardTitle></CardHeader>
          <CardContent className='flex flex-col gap-4 p-5 text-sm'>
            {product.short_description && <p>{product.short_description}</p>}
            {product.description && <p className='whitespace-pre-wrap'>{product.description}</p>}
            {product.extended_description_markdown && <MarkdownContent content={product.extended_description_markdown} />}
            {!product.short_description && !product.description && !product.extended_description_markdown && <p className='text-gray-500'>No descriptions added.</p>}
          </CardContent>
        </Card>
      </div>
      {!!product.variants?.length && (
        <Card className='gap-0 rounded-lg shadow-none'><CardHeader className='border-b border-border'><CardTitle>Variants</CardTitle></CardHeader><CardContent className='p-0'>
          <Table><TableHeader><TableRow><TableHead>SKU</TableHead><TableHead>Size</TableHead><TableHead>Colour</TableHead><TableHead>Price</TableHead><TableHead>Stock</TableHead></TableRow></TableHeader>
            <TableBody>{product.variants.map((variant) => <TableRow key={variant.id}><TableCell className='font-mono'>{variant.sku}</TableCell><TableCell>{variant.size ?? '—'}</TableCell><TableCell>{variant.color ?? '—'}</TableCell><TableCell><Money value={variant.price} /></TableCell><TableCell>{variant.stock}</TableCell></TableRow>)}</TableBody>
          </Table>
        </CardContent></Card>
      )}
      {(product.care_guide || product.size_guide || product.authenticity_guide || product.authenticity_information) && (
        <Card className='gap-0 rounded-lg shadow-none'><CardHeader className='border-b border-border'><CardTitle>Product information</CardTitle></CardHeader><CardContent className='p-5'>
          {product.care_guide && <DetailRow label='Care guide' value={product.care_guide.title} />}
          {product.size_guide && <DetailRow label='Size guide' value={product.size_guide.title} />}
          {product.authenticity_guide && (
            <DetailRow label='Authenticity guide' value={product.authenticity_guide.title} />
          )}
          {product.authenticity_information && <DetailRow label='Authenticity' value={<span className='whitespace-pre-wrap'>{product.authenticity_information}</span>} />}
        </CardContent></Card>
      )}
    </section>
  )
}
