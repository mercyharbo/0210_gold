import { Button } from '@/components/ui/button'
import { formatServerMoney } from '@/lib/commerce/money'
import { formatKaratLabel } from '@/lib/products/product-options'
import { filters, matches, needsReview, rateStatus, wat, type PricingRow } from '@/lib/pricing/gold-pricing'
import { useStoreGoldPricing } from '@/stores/hooks/use-admin-gold-pricing'

type Props = {
  owner: boolean
  rows: PricingRow[]
  now: number
  editable: boolean
  blocked: boolean
}

export function RateList({ owner, rows, now, editable, blocked }: Props) {
  const { filter, setFilter, open } = useStoreGoldPricing()
  const bases = owner ? (['selling', 'supplier'] as const) : (['selling'] as const)
  const visible = rows.filter((row) => matches(row, filter)).sort((a, b) => Number(b.enabled) - Number(a.enabled))
  const counts = [
    ['Enabled purities', rows.filter((row) => row.enabled).length],
    ['Valid selling rates', rows.filter((row) => row.status === 'Current').length],
    ['Missing selling rates', rows.filter((row) => row.status === 'Missing').length],
    ['Expired selling rates', rows.filter((row) => row.status === 'Expired').length],
  ]

  return (
    <>
      <dl className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
        {counts.map(([label, value]) => (
          <div key={label} className='grid gap-1 rounded-lg border p-4'>
            <dt className='text-sm text-gray-600'>{label}</dt>
            <dd className='text-2xl font-semibold tabular-nums'>{value}</dd>
          </div>
        ))}
      </dl>
      <div role='group' aria-label='Filter purities' className='flex flex-wrap gap-2'>
        {filters.filter((item) => owner || item !== 'Supplier').map((item) => (
          <Button
            key={item}
            size='sm'
            variant={filter === item ? 'default' : 'outline'}
            aria-pressed={filter === item}
            onClick={() => setFilter(item)}
          >
            {item}
          </Button>
        ))}
      </div>
      {!visible.length && <p role='status'>No purities match this filter.</p>}
      <ul className='min-w-0 divide-y rounded-lg border text-sm'>
        {visible.map((row) => (
          <li key={row.karat} className={owner ? 'grid min-w-0 gap-4 p-4 md:grid-cols-5' : 'grid min-w-0 gap-4 p-4 md:grid-cols-3'}>
            <h2 className='flex flex-wrap items-baseline gap-2'>
              <span className='text-lg font-semibold'>{formatKaratLabel(row.karat)}</span>
              <span className='text-gray-600'>{row.enabled ? 'Enabled' : 'Disabled'}</span>
            </h2>
            {bases.map((basis) => {
              const rate = row[basis]
              const label = basis === 'selling' ? 'Selling' : 'Supplier'
              const action = rate ? 'Edit' : 'Add'

              return (
                <div key={basis} className='flex min-w-0 items-start justify-between gap-2 md:col-span-2'>
                  <div className='grid min-w-0 gap-1 wrap-anywhere'>
                    <h3 className='text-gray-600'>{label} · {rateStatus(rate, now)}</h3>
                    {rate && (
                      <>
                        <p className='font-medium tabular-nums'>{formatServerMoney(rate.rate)}</p>
                        {row.enabled && basis === 'selling' && needsReview(rate.expires_at, now) && (
                          <p className='text-xs font-medium'>Review due. Expires {wat(rate.expires_at)}</p>
                        )}
                        <details className='text-xs leading-6 text-gray-600'>
                          <summary className='cursor-pointer hover:underline'>Rate details</summary>
                          <p>Source · {rate.source_label}</p>
                          <p>Observed · {wat(rate.observed_at)}</p>
                          <p>Updated · {wat(rate.updated_at)}</p>
                          <p>Expiry · {rate.expires_at ? wat(rate.expires_at) : 'No expiry'}</p>
                        </details>
                      </>
                    )}
                  </div>
                  {editable && row.enabled && (
                    <Button
                      size='sm'
                      variant='outline'
                      aria-label={[action, formatKaratLabel(row.karat), basis, 'rate'].join(' ')}
                      disabled={blocked}
                      onClick={() => open({ karat: row.karat, basis })}
                    >
                      {action}
                    </Button>
                  )}
                </div>
              )
            })}
          </li>
        ))}
      </ul>
    </>
  )
}
