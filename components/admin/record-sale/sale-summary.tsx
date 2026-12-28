import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useAdminAccess } from '@/hooks/use-admin-endpoint'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { formatServerMoney } from '@/lib/commerce/money'
import { wat } from '@/lib/pricing/gold-pricing'
import type { SaleReceipt } from '@/lib/validations/admin-sales'
import { channels, statuses } from '@/lib/admin/sale-history'

type Summary = { total: string; collected: string; balance_due: string | null }

export function SaleSummary({ values }: { values: Summary }) {
  const rows = [
    ['Sale total', formatServerMoney(values.total)],
    ['Received', formatServerMoney(values.collected)],
    ['Balance due', values.balance_due === null ? 'Check payment' : formatServerMoney(values.balance_due)],
  ]

  return (
    <dl className='grid gap-3 text-sm tabular-nums'>
      {rows.map(([label, value]) => (
        <div key={label} className='flex flex-wrap justify-between gap-2 last:border-t last:pt-3'>
          <dt className='text-muted-foreground'>{label}</dt>
          <dd className='wrap-anywhere font-medium'>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function SavedSale({ sale, again }: { sale: SaleReceipt; again: () => void }) {
  const access = useAdminAccess()
  const inventory = canOpenAdminPage(access.error ? undefined : access.data?.data, '/admin/inventory')

  return (
    <section className='flex max-w-2xl flex-col gap-5 rounded-xl border p-5 text-sm'>
      <div role='status' className='grid gap-1 wrap-anywhere'>
        <h2 className='text-base font-semibold'>{statuses[sale.status]} · {sale.reference}</h2>
        <p className='text-muted-foreground'>{channels[sale.channel]} · {wat(sale.created_at)}</p>
      </div>
      <SaleBreakdown sale={sale} />
      <div className='flex flex-wrap gap-2'>
        <Button onClick={again}>Record another sale</Button>
        {inventory && (
          <Button asChild variant='outline'>
            <Link href='/admin/inventory'>Return to inventory</Link>
          </Button>
        )}
      </div>
    </section>
  )
}

export function SaleBreakdown({ sale }: { sale: SaleReceipt }) {
  return (
    <>
      <ul className='divide-y border-y'>
        {sale.lines.map(({ snapshot, quantity, line_total }, index) => (
          <li key={index} className='flex flex-wrap justify-between gap-2 py-3 wrap-anywhere'>
            <div className='grid min-w-0 gap-1'>
              <h3 className='font-medium'>{snapshot.name}</h3>
              <p className='text-muted-foreground'>
                {[snapshot.variant_sku ?? snapshot.sku, snapshot.karat?.toUpperCase(),
                  snapshot.weight_grams && `${snapshot.weight_grams} g`, snapshot.size, snapshot.color,
                  snapshot.availability_mode === 'supplier' ? 'Supplier' : 'Owned stock'].filter(Boolean).join(' · ')}
              </p>
              <p>{quantity} × {formatServerMoney(snapshot.unit_price)}</p>
            </div>
            <strong className='font-medium'>{formatServerMoney(line_total)}</strong>
          </li>
        ))}
      </ul>
      <SaleSummary values={sale} />
    </>
  )
}
