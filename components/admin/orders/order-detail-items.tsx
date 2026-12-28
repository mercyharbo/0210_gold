import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminOrder } from '@/types/admin-orders'
import { OrderItemImage } from './order-item-image'

export function OrderDetailItems({ order }: { order: AdminOrder }) {
  return (
    <section aria-labelledby='order-items-heading' className='flex min-w-0 flex-col gap-5 border-b border-border py-6'>
      <h2 id='order-items-heading' className='text-base font-semibold'>Products and saved prices</h2>
      <ul className='flex flex-col gap-6'>
        {order.items.map((item, index) => (
          <li key={`${item.product_id}-${index}`} className='flex min-w-0 items-start gap-4'>
            <OrderItemImage url={item.image_url} alt={item.image_alt} name={item.name} />
            <div className='flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4'>
              <div className='flex min-w-0 flex-col gap-2'>
                <h3 className='text-sm font-medium wrap-anywhere'>{item.name}</h3>
                {(item.sku || item.variant_sku) && (
                  <p className='text-xs wrap-anywhere'>
                    {[item.sku && `SKU ${item.sku}`, item.variant_sku && `Variant ${item.variant_sku}`].filter(Boolean).join(' · ')}
                  </p>
                )}
                <p className='text-xs print:hidden'>{item.availability_mode === 'supplier' ? 'Supplier order' : 'Owned stock'}</p>
                {item.weight_grams && <p className='text-xs'>Weight: {item.weight_grams} g</p>}
                {[item.karat, item.color, item.size].some(Boolean) && <p className='text-xs wrap-anywhere'>{[item.karat, item.color, item.size].filter(Boolean).join(' · ')}</p>}
                <p className='text-xs'>Quantity {item.quantity} · {formatServerMoney(item.unit_price)} each</p>
                {item.price_breakdown && (
                  <div className='flex flex-col gap-1 text-xs tabular-nums'>
                    <p>Saved selling rate: {formatServerMoney(item.price_breakdown.selling_rate_per_gram)} per gram</p>
                    <p>Gold amount per piece: {formatServerMoney(item.price_breakdown.gold_amount)}</p>
                    <p>
                      Rounding per piece: {item.price_breakdown.rounding_adjustment.startsWith('-') && '−'}
                      {formatServerMoney(item.price_breakdown.rounding_adjustment.replace(/^-/, ''))}
                    </p>
                  </div>
                )}
                {(item.pricing_rate_revision || item.price_breakdown?.rate_revision) && (
                  <p className='text-xs wrap-anywhere print:hidden'>
                    Rate revision: {item.pricing_rate_revision || item.price_breakdown?.rate_revision}
                  </p>
                )}
              </div>
              <p className='shrink-0 text-sm font-semibold tabular-nums'>{formatServerMoney(item.line_total)}</p>
            </div>
          </li>
        ))}
      </ul>
      {!order.items.length && <p className='text-sm'>No saved item information is available.</p>}
    </section>
  )
}
