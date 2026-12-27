import { Button } from '@/components/ui/button'
import { formatServerMoney } from '@/lib/commerce/money'
import { wat } from '@/lib/pricing/gold-pricing'
import { actorLabel, changeLabel, methodLabels, versionPrice } from '@/lib/pricing/history'
import { formatKaratLabel } from '@/lib/products/product-options'
import { useStorePricingHistory } from '@/stores/hooks/use-pricing-history'
import type { RateVersion } from '@/types/pricing-history'

const headings = ['Rate', 'Previous', 'New', 'Change', 'Method', 'Administrator', 'Recorded', 'Details']

function fields(row: RateVersion) {
  return [
    formatKaratLabel(row.karat) + (row.basis === 'selling' ? ' selling' : ' supplier'),
    row.previous_rate ? formatServerMoney(row.previous_rate) : 'Not recorded',
    versionPrice(row),
    changeLabel(row),
    methodLabels[row.method],
    actorLabel(row.actor_name, row.actor_id),
    wat(row.recorded_at),
  ]
}

function DetailsButton({ item }: { item: RateVersion }) {
  const { select } = useStorePricingHistory()

  return (
    <Button
      variant='outline'
      size='sm'
      aria-label={'View details for ' + item.karat + ' ' + item.basis + ' rate recorded ' + wat(item.recorded_at)}
      onClick={() => select(item.id)}
    >
      View details
    </Button>
  )
}

export function HistoryTable({ items }: { items: RateVersion[] }) {
  return (
    <>
      <ul className='grid min-w-0 gap-3 lg:hidden'>
        {items.map((item) => (
          <li key={item.id} className='grid min-w-0 gap-4 rounded-lg border p-4'>
            <dl className='grid min-w-0 gap-2 text-sm'>
              {fields(item).map((value, index) => (
                <div key={headings[index]} className='flex justify-between gap-3'>
                  <dt className='text-gray-600'>{headings[index]}</dt>
                  <dd className='min-w-0 text-right wrap-anywhere'>{value}</dd>
                </div>
              ))}
            </dl>
            <DetailsButton item={item} />
          </li>
        ))}
      </ul>
      <div className='hidden rounded-lg border lg:block'>
        <table className='w-full table-fixed text-left text-sm'>
          <caption className='sr-only'>Gold rate changes, newest first</caption>
          <thead className='bg-gray-50'>
            <tr>
              {headings.map((heading) => (
                <th
                  key={heading}
                  scope='col'
                  className={heading === 'Details' ? 'w-32 p-3 font-medium' : 'p-3 font-medium wrap-anywhere'}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className='border-t hover:bg-gray-50'>
                {fields(item).map((value, index) => (
                  <td key={headings[index]} className='px-3 py-4 wrap-anywhere tabular-nums'>{value}</td>
                ))}
                <td className='p-3'><DetailsButton item={item} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
