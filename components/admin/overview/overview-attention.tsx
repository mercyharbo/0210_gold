import Link from 'next/link'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import type { AdminOverview } from '@/types/admin-overview'
import type { AdminAccess } from '@/types/admin-user-roles'

type Props = {
  attention: AdminOverview['attention']
  access?: AdminAccess
}

export function OverviewStock({ attention, access }: Props) {
  const items = [
    ['Available units', attention.available_units],
    ['Low stock · 1–5 units', attention.low_stock_products],
    ['Out of stock', attention.out_of_stock_products],
  ] as const

  return (
    <section className='grid min-w-0 gap-5 rounded-xl border p-5 xl:grid-cols-4 xl:items-center'>
      <div className='grid gap-1'>
        <h2 className='font-semibold'>Stock now</h2>
        <p className='text-xs text-muted-foreground'>Active owned stock after reservations.</p>
        {canOpenAdminPage(access, '/admin/inventory') && (
          <Link href='/admin/inventory' className='w-fit text-sm text-primary underline underline-offset-4'>
            View inventory
          </Link>
        )}
      </div>
      <dl className='grid gap-4 sm:grid-cols-3 xl:col-span-3'>
        {items.map(([label, count], index) => (
          <div key={label} className='flex flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-start'>
            <dt className='text-sm'>{label}</dt>
            <dd className='text-xl font-semibold tabular-nums'>
              {count.toLocaleString('en-NG')}
              {index > 0 && (
                <span className='text-xs font-normal text-muted-foreground'> {count === 1 ? 'product' : 'products'}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function OverviewAttention({ attention, access }: Props) {
  const items = [
    ['Pending decisions', attention.pending_decisions],
    ['Payment reviews', attention.payment_reviews],
    ['Inspection holds', attention.inspection_holds],
    ['Refund follow-up', attention.refund_follow_up],
    ['Awaiting preparation', attention.awaiting_preparation],
    ['Ready to dispatch', attention.ready_to_dispatch],
  ] as const

  return (
    <section
      aria-labelledby='attention-title'
      className='flex min-w-0 flex-col gap-4 rounded-xl border bg-background p-5 sm:p-6 xl:min-h-112'
    >
      <div className='grid gap-1'>
        <h2 id='attention-title' className='text-base font-semibold'>Needs attention</h2>
        <p className='text-sm'>Current orders across all dates.</p>
      </div>
      <dl className='divide-y divide-border'>
        {items.map(([label, count]) => (
          <div key={label} className='flex items-center justify-between gap-3 py-3 text-sm'>
            <dt>{label}</dt>
            <dd className='font-semibold tabular-nums'>{count.toLocaleString('en-NG')}</dd>
          </div>
        ))}
      </dl>
      <div className='flex flex-wrap gap-4 text-sm text-primary underline-offset-4'>
        {canOpenAdminPage(access, '/admin/orders') && (
          <Link href='/admin/orders' className='underline'>View orders</Link>
        )}
        {canOpenAdminPage(access, '/admin/refunds') && (
          <Link href='/admin/refunds' className='underline'>View refunds</Link>
        )}
      </div>
    </section>
  )
}
