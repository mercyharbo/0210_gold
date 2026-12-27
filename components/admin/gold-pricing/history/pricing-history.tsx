'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { AdminRecordPagination } from '@/components/admin/customer-review-shared'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAdminAccess, useAdminPricingHistory } from '@/hooks/use-admin-endpoint'
import { useStorePricingHistory } from '@/stores/hooks/use-pricing-history'
import { GoldPricingLoading } from '../loading'
import { HistoryTable } from './history-table'
import { HistoryDetails } from './history-details'
import { HistoryFilters } from './history-filters'

export function PricingHistory() {
  const access = useAdminAccess()
  const admin = access.data?.data
  const owner = admin?.role === 'super_admin'
  const allowed = !access.error && (owner || !!admin?.permissions.includes('gold_rates.view'))
  const { page, filters, selectedId, filtering, setFiltering, setPage, reset } = useStorePricingHistory()
  const history = useAdminPricingHistory(filters, page, allowed)

  const error = access.error || history.error
  const restricted = !allowed || error?.status === 401 || error?.status === 403
  const result = restricted ? undefined : history.data?.data
  const data = owner || result?.summary.supplier === null ? result : undefined
  const selected = data?.items.find((item) => item.id === selectedId)
  const active = Object.values(filters).filter(Boolean).length
  const counts = data ? [
    ['Total changes', data.total],
    ['Selling changes', data.summary.selling],
    ['Supplier changes', data.summary.supplier],
    ['Market approvals', data.summary.approvals],
  ] as const : []

  useEffect(() => reset, [reset, owner])

  function refresh() {
    if (access.error) void access.mutate().catch(() => undefined)
    else void history.mutate().catch(() => undefined)
  }

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <Link href='/admin/gold-pricing' className='w-fit text-sm underline underline-offset-4'>
        Back to Gold pricing
      </Link>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <AdminPageHeader
          title='Pricing history'
          description='Review recorded changes in NGN per gram. Dates and times use West Africa Time (WAT).'
        />
        <div className='flex flex-wrap gap-2'>
          <Button variant='outline' disabled={!allowed || history.isValidating} onClick={refresh}>
            {history.isValidating ? 'Refreshing…' : 'Refresh'}
          </Button>
          <Button disabled={!data} onClick={() => setFiltering(true)}>
            Filters{active ? ' (' + active + ')' : ''}
          </Button>
          {active > 0 && <Button variant='ghost' onClick={reset}>Reset filters</Button>}
        </div>
      </div>
      {error && <ApiFeedback error message={error.message} onRetry={refresh} isRetrying={history.isValidating} />}
      {!error && !data && <GoldPricingLoading />}
      {data && (
        <>
          <dl className={owner ? 'grid grid-cols-2 gap-3 lg:grid-cols-4' : 'grid gap-3 sm:grid-cols-3'}>
            {counts.map(([label, count]) => count !== null && (
              <div key={label} className='grid gap-1 rounded-lg border p-4'>
                <dt className='text-sm text-gray-600'>{label}</dt>
                <dd className='text-2xl font-semibold tabular-nums'>{count.toLocaleString('en-NG')}</dd>
              </div>
            ))}
          </dl>
          {data.items.length ? (
            <HistoryTable items={data.items} />
          ) : (
            <p role='status' className='rounded-lg border p-6 text-sm'>
              {active ? 'No changes match these filters.' : 'No pricing changes have been recorded yet.'}
            </p>
          )}
          {data.total > 0 && (
            <AdminRecordPagination
              label='Pricing history pages'
              page={data.page}
              pageSize={data.page_size}
              total={data.total}
              disabled={history.isValidating}
              onPageChange={setPage}
            />
          )}
          {filtering && <HistoryFilters actors={data.actors} owner={owner} />}
          {selected && <HistoryDetails item={selected} owner={owner} />}
        </>
      )}
    </div>
  )
}
