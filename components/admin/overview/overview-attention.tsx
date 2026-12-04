import type { AdminOverview } from '@/types/admin-overview'
import { AlertCircle, Boxes, PackageCheck } from 'lucide-react'

export function OverviewAttention({
  attention,
}: {
  attention: AdminOverview['attention']
}) {
  const items = [
    {
      label: 'Awaiting preparation',
      value: attention.awaiting_preparation,
      icon: PackageCheck,
      tone: 'text-foreground',
      description: 'Paid orders ready for preparation.',
    },
    {
      label: 'Payment reviews',
      value: attention.payment_reviews,
      icon: AlertCircle,
      tone: 'text-warning',
      description: 'Payments that need a closer look.',
    },
    {
      label: 'Low-stock products',
      value: attention.low_stock_products,
      icon: Boxes,
      tone: 'text-destructive',
      description: 'Five or fewer units available, including out of stock.',
    },
  ]

  return (
    <section
      aria-labelledby='attention-title'
      className='flex h-112 min-h-0 min-w-0 flex-col gap-5 rounded-xl border border-border bg-background p-5 sm:p-6'
    >
      <div className='flex flex-col gap-1'>
        <h2 id='attention-title' className='text-base font-semibold'>
          Needs attention
        </h2>
        <p className='text-sm'>Current totals across all dates.</p>
      </div>
      <dl
        tabIndex={0}
        aria-label='Current operational attention counts'
        className='scrollbar-hide flex min-h-0 flex-1 flex-col divide-y divide-border overflow-y-auto rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      >
        {items.map(({ label, value, icon: Icon, tone, description }) => (
          <div
            key={label}
            className='flex flex-col gap-2 py-4 first:pt-0 last:pb-0'
          >
            <div className='flex items-start justify-between gap-3'>
              <dt className='flex items-center gap-2 text-sm font-medium'>
                <Icon
                  aria-hidden='true'
                  className={`size-4 shrink-0 ${tone}`}
                />
                {label}
              </dt>
              <dd className={`text-xl font-semibold tabular-nums ${tone}`}>
                {value.toLocaleString('en-NG')}
              </dd>
            </div>
            <p className='text-sm'>{description}</p>
          </div>
        ))}
      </dl>
    </section>
  )
}
