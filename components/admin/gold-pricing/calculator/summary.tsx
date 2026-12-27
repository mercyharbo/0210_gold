import { difference } from '@/lib/pricing/market'
import { formatServerMoney as money } from '@/lib/commerce/money'
import type { Estimate } from '@/types/pricing-calculator'

const labels = {
  loss: 'Loss',
  break_even: 'Break-even',
  below_target: 'Below target',
  target_met: 'Target met',
}

function Line({ label, value }: { label: string, value: string }) {
  return (
    <div className='flex flex-wrap justify-between gap-2'>
      <dt className='text-gray-600'>{label}</dt>
      <dd className='font-medium tabular-nums'>{value}</dd>
    </div>
  )
}

export function Summary({ result }: { result: Estimate | null }) {
  if (!result) {
    return (
      <div className='grid gap-2'>
        <h2 className='font-semibold'>Private estimate</h2>
        <p className='text-sm text-gray-600'>Calculate to see your break-even price, target and estimated contribution.</p>
      </div>
    )
  }
  const { current, status } = result

  return (
    <div className='grid gap-5 wrap-anywhere text-sm'>
      <div className='grid gap-1'>
        <h2 className='font-medium'>
          {result.mode === 'selling' ? 'Suggested selling price' : result.mode === 'discount' ? 'Discounted price' : 'Selling price'}
        </h2>
        <p className='text-2xl font-semibold tabular-nums'>{money(result.evaluated_total)}</p>
        <p className={status === 'loss' ? 'font-medium text-red-700' : 'font-medium'}>{labels[status]}</p>
      </div>
      <dl className='grid gap-2'>
        {result.mode === 'discount' && (
          <>
            <Line label='Original price' value={money(result.original_price)} />
            <Line label='Discount' value={money(result.discount)} />
          </>
        )}
        {result.supplier_rate && <Line label='Supplier per gram' value={money(result.supplier_rate)} />}
        <Line label='Supplier cost' value={money(result.supplier_cost)} />
        <Line label='Total costs including supplier' value={money(result.order_costs)} />
        <Line label='Estimated payment fee' value={money(result.estimated_payment_fee)} />
        <Line label='Estimated contribution' value={difference(result.estimated_contribution)} />
        <Line label='Share of price' value={result.contribution_percent + '%'} />
      </dl>
      <dl className='grid gap-2 border-t pt-4'>
        <Line label='Break-even price' value={money(result.break_even)} />
        <Line label={'Price for ' + result.target_percent + '% target'} value={money(result.proposed_total)} />
        {result.suggested_rate && <Line label='Target per gram at this weight' value={money(result.suggested_rate)} />}
        {result.mode === 'discount' && (
          <>
            <Line label='Max discount from original before loss' value={money(result.max_break_even_discount)} />
            <Line label='Max discount from original at target' value={money(result.max_target_discount)} />
          </>
        )}
      </dl>
      {current && (
        <section className='grid gap-3 border-t pt-4'>
          <h3 className='font-semibold'>Selling rate at calculation time</h3>
          <dl className='grid gap-2'>
            <Line label='All-inclusive rate per gram' value={money(result.current_rate)} />
            <Line label='Selling price' value={money(current.total)} />
            <Line label='Payment fee' value={money(current.fee)} />
            <Line label='Contribution' value={difference(current.contribution)} />
            <Line label={labels[current.status]} value={current.percent + '%'} />
          </dl>
        </section>
      )}
      {result.warnings.length > 0 && (
        <ul className='grid list-disc gap-2 rounded-lg bg-amber-50 py-3 pr-3 pl-7 text-amber-950'>
          {result.warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
      )}
      <p className='text-gray-600'>
        This estimate excludes unentered overheads and taxes. Actual net profit may differ.
        {result.suggested_rate && ' Fixed expenses change the target per gram at other weights.'}
      </p>
    </div>
  )
}
