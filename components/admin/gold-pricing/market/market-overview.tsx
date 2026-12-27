import { Button } from '@/components/ui/button'
import { formatServerMoney } from '@/lib/commerce/money'
import { needsReview, rateChange, wat } from '@/lib/pricing/gold-pricing'
import { remaining } from '@/lib/pricing/market'
import { formatKaratLabel } from '@/lib/products/product-options'
import { useStoreGoldPricing } from '@/stores/hooks/use-admin-gold-pricing'
import type { MarketReview } from '@/types/gold-market'

type Props = { data: MarketReview; now: number; blocked: boolean }

export function MarketOverview({ data, now, blocked }: Props) {
  const { reviewMarket } = useStoreGoldPricing()
  const figures = [
    ['Gold per troy ounce', '$' + Number(data.usd_per_ounce).toLocaleString('en-US', { maximumFractionDigits: 4 }), wat(data.gold_at)],
    ['NGN per USD', '₦' + Number(data.ngn_per_usd).toLocaleString('en-NG', { maximumFractionDigits: 4 }), wat(data.fx_at)],
    ['24K reference', formatServerMoney(data.reference_24k), 'Per gram before markup'],
    ['Reference validity', remaining(data.expires_at, now), wat(data.expires_at)],
  ]

  return (
    <>
      <dl className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        {figures.map(([title, value, note]) => (
          <div key={title} className='grid min-w-0 gap-2 rounded-lg border p-4'>
            <dt className='text-sm text-gray-600'>{title}</dt>
            <dd className='grid gap-1 wrap-anywhere'>
              <span className='text-xl font-semibold tabular-nums'>{value}</span>
              <span className='text-xs text-gray-600'>{note}</span>
            </dd>
          </div>
        ))}
      </dl>
      <section className='grid min-w-0 gap-4'>
        <div className='grid gap-1'>
          <h2 className='text-base font-semibold'>Compare rates per gram</h2>
          <p className='text-sm leading-6 text-gray-600'>
            Suggestions use {data.default_markup_percent}% markup on supplier cost. Check the supplier quote before approving.
            Selling rates are due for review after 24 hours and expire after 48 hours.
          </p>
        </div>
        {!data.choices.length && <p role='status'>Enable a purity in Gold pricing to start reviewing rates.</p>}
        <ul className='grid min-w-0 gap-3'>
          {data.choices.map((row) => {
            const expired = row.selling_expires_at && Date.parse(row.selling_expires_at) <= now
            const belowCost = row.supplier_rate && row.selling_rate && Number(row.selling_rate) <= Number(row.supplier_rate)
            const label = formatKaratLabel(row.karat)

            return (
              <li key={row.karat} className='flex min-w-0 flex-col gap-4 rounded-lg border p-4 lg:flex-row lg:items-center'>
                <h3 className='font-semibold lg:w-12'>{label}</h3>
                <dl className='grid min-w-0 flex-1 grid-cols-2 gap-4 wrap-anywhere text-sm sm:grid-cols-4'>
                  <div>
                    <dt className='text-gray-600'>Market</dt>
                    <dd>{formatServerMoney(row.rate)}</dd>
                  </div>
                  <div>
                    <dt className='text-gray-600'>Supplier</dt>
                    <dd>{row.supplier_rate ? formatServerMoney(row.supplier_rate) : 'Missing'}</dd>
                  </div>
                  <div>
                    <dt className='text-gray-600'>Last selling rate</dt>
                    <dd className='grid gap-1'>
                      {row.selling_rate ? formatServerMoney(row.selling_rate) : 'Missing'}
                      {belowCost && <span className='text-xs font-medium'>At or below cost</span>}
                      {needsReview(row.selling_expires_at, now) && <span className='text-xs font-medium'>Review due</span>}
                      {row.selling_expires_at && (
                        <span className='text-xs'>{expired ? 'Expired' : 'Expires'} {wat(row.selling_expires_at)}</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className='text-gray-600'>Suggested</dt>
                    <dd className='grid gap-1'>
                      {row.suggested_rate ? formatServerMoney(row.suggested_rate) : 'Choose a method'}
                      {row.suggested_rate && row.selling_rate && (
                        <span className='text-xs text-gray-600'>{rateChange(row.selling_rate, row.suggested_rate)}</span>
                      )}
                    </dd>
                  </div>
                </dl>
                <Button disabled={blocked} variant='outline' aria-label={'Review ' + label} onClick={() => reviewMarket(row.karat)}>
                  Review
                </Button>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}
