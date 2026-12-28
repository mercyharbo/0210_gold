import { Banknote, CreditCard, ReceiptText, ShoppingBag } from 'lucide-react'
import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminOverview } from '@/types/admin-overview'

export function OverviewMetrics({ metrics }: { metrics: AdminOverview['metrics'] }) {
  const cards = [
    {
      label: 'Accepted sales',
      value: formatServerMoney(metrics.accepted_sales),
      icon: Banknote,
      detail: `${metrics.accepted_orders.toLocaleString('en-NG')} accepted orders`,
    },
    { label: 'Paid orders', value: metrics.paid_orders.toLocaleString('en-NG'), icon: CreditCard },
    { label: 'Average paid order', value: formatServerMoney(metrics.average_order_value), icon: ReceiptText },
    { label: 'Orders placed', value: metrics.orders_placed.toLocaleString('en-NG'), icon: ShoppingBag },
  ]

  return (
    <dl className='grid gap-4 sm:grid-cols-2 2xl:grid-cols-4'>
      {cards.map(({ label, value, icon: Icon, detail }) => (
        <div key={label} className='flex min-w-0 items-center gap-4 rounded-xl border border-border bg-background p-5'>
          <span className='flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary'>
            <Icon aria-hidden='true' className='size-6' />
          </span>
          <div className='flex min-w-0 flex-col gap-2'>
            <dt className='text-sm'>{label}</dt>
            <dd className='text-xl font-semibold tabular-nums wrap-anywhere'>
              {value}
              {detail && <span className='block text-xs font-normal text-muted-foreground'>{detail}</span>}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  )
}
