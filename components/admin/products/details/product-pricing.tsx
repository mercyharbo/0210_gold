import { CatalogPriceLabel } from '@/components/catalog/price'
import { formatServerMoney } from '@/lib/commerce/money'
import { formatKaratLabel } from '@/lib/products/product-options'
import { formatMeasurement } from '@/lib/catalog/product-information'
import { ProductAvailability } from '../product-availability'
import { DetailRow, DetailSection, type DetailProps } from './detail-section'

const reasons: Record<string, string> = {
  GOLD_OPTION_UNAVAILABLE: 'No eligible gold option has both availability and a usable rate.',
  GOLD_RATE_UNAVAILABLE: 'A required gold rate or weight is unavailable.',
  VARIANT_UNAVAILABLE: 'No variant is currently available.',
  PRICE_ON_REQUEST: 'This legacy product needs a configured selling price.',
}

export function ProductPricing({ product }: DetailProps) {
  const price = product.display_price
  const gold = product.is_gold_karat_priced
  const variants = Boolean(product.variants?.length)
  const starting = product.pricing_type === 'starting_from'
  const breakdown = price.breakdown
  const method = variants ? 'Variant prices' : gold ? 'Gold rate' : 'Fixed price'

  return (
    <DetailSection title='Pricing'>
      <dl>
        <DetailRow label='Pricing method'>{product.pricing_type === 'price_on_request' ? 'Legacy enquiry' : method}</DetailRow>
        <DetailRow label='Selling price (NGN)'>
          <CatalogPriceLabel price={price} starting={starting} />
        </DetailRow>
        {!variants && !gold && product.price != null && (
          <DetailRow label='Configured price'>{formatServerMoney(product.price)}</DetailRow>
        )}
        {gold && (
          <>
            {price.karat && <DetailRow label='Priced karat'>{formatKaratLabel(price.karat)}</DetailRow>}
            {!product.uses_gold_options && (
              <DetailRow label='Making charge'>{formatServerMoney(product.making_charge)}</DetailRow>
            )}
            <DetailRow label='Fixed addition'>{formatServerMoney(product.retail_addition_fixed)}</DetailRow>
            <DetailRow label='Addition per gram'>{formatServerMoney(product.retail_addition_per_gram)}</DetailRow>
            <DetailRow label='Percentage addition'>{product.retail_addition_percent ?? '0'}%</DetailRow>
            <DetailRow label='Customer breakdown'>
              {breakdown ? 'Shown' : product.show_gold_breakdown ? 'Enabled, currently unavailable' : 'Hidden'}
            </DetailRow>
          </>
        )}
      </dl>
      {!price.available && (
        <p className='rounded-md bg-gray-50 p-3 text-gray-700'>
          {reasons[price.reason ?? ''] || 'Review the pricing configuration before publishing.'}
        </p>
      )}
      {breakdown && (
        <details>
          <summary className='cursor-pointer font-medium hover:underline'>Customer price breakdown</summary>
          <dl className='pt-4'>
            <DetailRow label='Weight'>{formatMeasurement(breakdown.weight_grams, 'g')}</DetailRow>
            <DetailRow label='Selling rate per gram'>{formatServerMoney(breakdown.selling_rate_per_gram)}</DetailRow>
            <DetailRow label='Gold value'>{formatServerMoney(breakdown.gold_amount)}</DetailRow>
            <DetailRow label='Making charge'>{formatServerMoney(breakdown.making_charge)}</DetailRow>
            <DetailRow label='Fixed addition'>{formatServerMoney(breakdown.retail_fixed)}</DetailRow>
            <DetailRow label='Weight addition'>{formatServerMoney(breakdown.retail_per_gram_amount)}</DetailRow>
            <DetailRow label='Percentage amount'>{formatServerMoney(breakdown.retail_percentage_amount)}</DetailRow>
            <DetailRow label='Rounding (NGN)'>{breakdown.rounding_adjustment}</DetailRow>
            <DetailRow label='Total'>{formatServerMoney(breakdown.total)}</DetailRow>
          </dl>
        </details>
      )}
    </DetailSection>
  )
}

export function ProductInventory({ product }: DetailProps) {
  const supplier = product.availability_mode === 'supplier'

  return (
    <DetailSection title='Inventory'>
      <dl>
        <DetailRow label='Stock source'><ProductAvailability product={product} /></DetailRow>
        <DetailRow label='Recorded pieces'>{product.stock}</DetailRow>
        {!supplier && (
          <DetailRow label='Available pieces'>{product.available_stock ?? 'Unavailable'}</DetailRow>
        )}
      </dl>
      <p className='text-sm leading-6 text-gray-600'>
        {supplier
          ? 'The supplier availability setting controls purchasing independently of recorded stock.'
          : 'Available pieces exclude stock held for pending orders.'}
      </p>
    </DetailSection>
  )
}
