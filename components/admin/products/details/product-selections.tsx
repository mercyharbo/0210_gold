import Image from 'next/image'
import { formatMeasurement } from '@/lib/catalog/product-information'
import { formatServerMoney } from '@/lib/commerce/money'
import { formatKaratLabel } from '@/lib/products/product-options'
import { DetailSection, type DetailProps } from './detail-section'
import { CopySku } from '../copy-sku'

function Stock({ recorded, available, supplier }: {
  recorded: number
  available: number
  supplier?: boolean
}) {
  return (
    <div className='flex flex-wrap gap-x-5 gap-y-1 tabular-nums'>
      <span>Recorded: {recorded}</span>
      {supplier === undefined
        ? <span>Available: {available}</span>
        : <span>{supplier ? 'Supplier available' : 'Supplier unavailable'}</span>}
    </div>
  )
}

export function ProductGoldOptions({ product }: DetailProps) {
  const options = product.gold_options
  if (!options?.length) return null
  const ranges = options.some((row) => row.max_weight_grams != null)
  const supplier = product.availability_mode === 'supplier'

  return (
    <DetailSection title={ranges ? 'Gold weight ranges' : 'Exact gold weights'}>
      <p className='text-gray-600'>
        {ranges
          ? 'Each karat shares its piece count across all weights in its range.'
          : 'Stock is counted in pieces for each karat and weight.'}
      </p>
      <ul className='divide-y divide-border'>
        {options.map((row) => (
          <li key={row.id} className='flex flex-wrap justify-between gap-3 py-3 first:pt-0 last:pb-0'>
            <span className='font-medium'>
              {formatKaratLabel(row.karat)} · {row.max_weight_grams && row.max_weight_grams > 1
                ? '1–' + row.max_weight_grams + ' g'
                : formatMeasurement(row.weight_grams, 'g')}
            </span>
            <Stock
              recorded={row.stock}
              available={row.available_stock}
              supplier={supplier ? Boolean(row.supplier_available) : undefined}
            />
          </li>
        ))}
      </ul>
    </DetailSection>
  )
}

export function ProductVariants({ product }: DetailProps) {
  if (!product.variants?.length) return null
  const supplier = product.availability_mode === 'supplier'

  return (
    <DetailSection title='Variants'>
      <ul className='divide-y divide-border'>
        {product.variants.map((row) => {
          const images = row.image_ids?.length
            ? row.image_ids.flatMap((id) => product.images.filter((image) => image.media_id === id))
            : product.images.slice(0, 1)

          return (
            <li key={row.id} className='flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0'>
              <div className='flex min-w-0 flex-col gap-2'>
                <div className='flex flex-wrap items-center gap-2 font-medium'>
                  {row.sku}<CopySku sku={row.sku} />
                </div>
                <p className='text-gray-600'>Size: {row.size || '—'} · Colour: {row.color || '—'}</p>
                <div className='flex flex-wrap gap-2'>
                  {images.map((image) => (
                    <Image
                      key={image.media_id}
                      src={image.url}
                      alt={image.alt || row.sku}
                      width={48}
                      height={48}
                      className='size-12 rounded-md border border-border object-contain'
                    />
                  ))}
                  {!row.image_ids?.length && <span className='self-center text-xs text-gray-600'>Uses product gallery</span>}
                </div>
              </div>
              <div className='flex flex-col gap-2'>
                <span className='font-semibold'>{formatServerMoney(row.price)}</span>
                <Stock recorded={row.stock} available={row.available_stock} supplier={supplier ? row.available : undefined} />
                {!supplier && <span className='text-gray-600'>{row.available ? 'Available' : 'Unavailable'}</span>}
              </div>
            </li>
          )
        })}
      </ul>
    </DetailSection>
  )
}
