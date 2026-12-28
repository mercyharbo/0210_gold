import Link from 'next/link'
import { Package } from 'lucide-react'
import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminOverview } from '@/types/admin-overview'

export function OverviewProducts({ products, canEdit }: { products: AdminOverview['top_products']; canEdit: boolean }) {
  return (
    <section aria-labelledby='top-products-title' className='flex h-full min-w-0 flex-col gap-5 rounded-xl border border-border bg-background p-5 sm:p-6'>
      <div className='flex flex-col gap-1'>
        <h2 id='top-products-title' className='text-base font-semibold'>Top-selling products</h2>
        <p className='text-sm'>Ranked by units in accepted website orders.</p>
      </div>
      {products.length ? (
        <ol className='divide-y divide-border'>
          {products.map((product, index) => (
            <li key={`${product.product_id ?? product.name}-${index}`} className='flex min-w-0 items-start gap-3 py-4 first:pt-0 last:pb-0'>
              <span className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-gray-50 text-primary'>
                <Package aria-hidden='true' className='size-5' />
              </span>
              <div className='flex min-w-0 flex-col gap-1 text-sm'>
                {product.product_id && canEdit ? (
                  <Link href={`/admin/products/${encodeURIComponent(product.product_id)}/edit`} className='font-medium wrap-anywhere underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'>{product.name}</Link>
                ) : <p className='font-medium wrap-anywhere'>{product.name}</p>}
                <p>{product.quantity.toLocaleString('en-NG')} units sold</p>
                <p className='tabular-nums wrap-anywhere'>{formatServerMoney(product.amount)}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : <p className='py-6 text-sm'>No products sold in this period.</p>}
    </section>
  )
}
