import { Banknote, CircleDollarSign, Clock3, ReceiptText } from 'lucide-react'
import { CustomerMetric } from '@/components/admin/customers/customer-metric'
import { Skeleton } from '@/components/ui/skeleton'
import { formatServerMoney } from '@/lib/commerce/money'
import type { SaleTotals } from '@/types/admin-sales'

const measures = [
  ['total', 'Total sales', ReceiptText],
  ['collected', 'Amount collected', Banknote],
  ['balance_due', 'Outstanding balance', CircleDollarSign],
  ['open_deposits', 'Open deposits', Clock3],
] as const

export function SalesTotals({ summary }: { summary?: SaleTotals }) {
  return (
    <section aria-label='Filtered sales totals' className='grid gap-3'>
      <dl className='grid gap-3 @lg:grid-cols-2 @6xl:grid-cols-4'>
        {measures.map(([key, label, icon]) => (
          <CustomerMetric
            key={key}
            label={label}
            icon={icon}
            value={summary && (key === 'open_deposits'
              ? summary[key].toLocaleString('en-NG')
              : formatServerMoney(summary[key]))}
          />
        ))}
      </dl>
      <p className='text-sm text-muted-foreground'>
        Totals cover all matching deposits and paid sales. Dates refer to when sales were recorded in Lagos.
        Amounts collected include later payments.
      </p>
    </section>
  )
}

export function SalesLoading({ rowsOnly = false }: { rowsOnly?: boolean }) {
  return (
    <section role='status' aria-label='Loading external sales' className='@container grid gap-4 motion-reduce:[&_*]:animate-none'>
      {!rowsOnly && (
        <>
          <Skeleton className='h-10 w-40' />
          <SalesTotals />
          <Skeleton className='h-10 w-full' />
        </>
      )}
      {[1, 2, 3, 4].map(row => <Skeleton key={row} className='h-20 w-full' />)}
    </section>
  )
}
