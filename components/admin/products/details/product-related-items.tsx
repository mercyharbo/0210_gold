import Image from 'next/image'
import Link from 'next/link'
import { CatalogPriceLabel } from '@/components/catalog/price'
import { StatusBadge } from '@/components/ui/status-badge'
import type { DetailProps } from './detail-section'

export function ProductRelatedItems({ product }: DetailProps) {
  const items = product.related_products

  return (
    <section className='grid min-w-0 gap-5 border-t border-gray-200 pt-6 text-sm'>
      <h2 className='text-xl font-medium'>Related products</h2>
      {!items ? (
        <p role='status'>Related product details are unavailable.</p>
      ) : !items.length ? (
        <p className='text-gray-600'>No products selected manually.</p>
      ) : (
        <ol className='grid min-w-0 gap-4 md:grid-cols-2'>
          {items.map((item) => (
            <li key={item.id} className='min-w-0'>
              <Link
                href={'/admin/products/' + encodeURIComponent(item.id)}
                prefetch={false}
                className='flex h-full items-center gap-4 rounded-md border border-border p-3 hover:border-primary focus-visible:ring-2'
              >
                {item.image && (
                  <Image
                    src={item.image.url}
                    alt={item.image.alt || item.name}
                    width={80}
                    height={80}
                    className='size-16 shrink-0 rounded-md object-contain'
                  />
                )}
                <div className='flex min-w-0 flex-col items-start gap-1'>
                  <span className='font-medium'>{item.name}</span>
                  <span className='text-xs text-gray-600'>{item.sku || 'SKU not assigned'}</span>
                  <CatalogPriceLabel price={item.display_price} starting={item.pricing_type === 'starting_from'} />
                  <StatusBadge status={item.status} />
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
