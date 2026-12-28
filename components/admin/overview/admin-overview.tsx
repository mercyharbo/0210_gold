'use client'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAdminAccess, useAdminCollections, useAdminOverview } from '@/hooks/use-admin-endpoint'
import { historyAccess } from '@/lib/admin/inventory-history'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { ChannelResults } from '@/components/admin/inventory-history/history-results'
import type { OverviewPeriod } from '@/types/admin-overview'
import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { OverviewAttention, OverviewStock } from './overview-attention'
import { OverviewLoading } from './overview-loading'
import { OverviewMetrics } from './overview-metrics'
import { OverviewOrders } from './overview-orders'
import { OverviewProducts } from './overview-products'
import { OverviewTrend } from './overview-trend'

const periods: Record<OverviewPeriod, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeZone: 'Africa/Lagos',
  }).format(new Date(value))
}

export function AdminOverview() {
  const [period, setPeriod] = useState<OverviewPeriod>('30d')
  const accessRead = useAdminAccess()
  const access = accessRead.error ? undefined : accessRead.data?.data
  const {
    data: response,
    error,
    isLoading,
    isValidating,
    mutate,
  } = useAdminOverview(period)
  const restricted = error?.status === 401 || error?.status === 403
  const data = restricted ? undefined : response?.data
  const dates = data && historyAccess(access).reports
    ? { date_from: data.start_date, date_to: data.end_date }
    : null
  const collections = useAdminCollections(dates)
  const busy = isLoading || isValidating || collections.isValidating

  function changePeriod(value: string) {
    if (value === '7d' || value === '30d' || value === '90d') {
      setPeriod(value)
    }
  }

  function refresh() {
    void mutate().catch(() => undefined)
    if (dates) void collections.mutate().catch(() => undefined)
  }

  return (
    <section
      aria-labelledby='overview-title'
      className='@container flex min-w-0 flex-col gap-6 print:hidden'
    >
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex flex-col gap-2'>
          <h1 id='overview-title' className='text-2xl font-semibold'>
            Overview
          </h1>
          <p className='text-sm'>
            Website payments use the Bachs sandbox. Stock and order alerts reflect current records.
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-3'>
          <Select value={period} onValueChange={changePeriod}>
            <SelectTrigger
              aria-label='Reporting period'
              size='md'
              className='w-40 rounded-md'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(periods).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant='outline'
            onClick={refresh}
            disabled={busy}
            className='h-10 rounded-md'
          >
            <RefreshCw
              aria-hidden='true'
              className='size-4'
            />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className='flex flex-col gap-2'>
          {data && (
            <p className='text-sm'>
              The latest update could not be loaded. Showing the previous
              results below.
            </p>
          )}
          <ApiFeedback
            error
            message={error.message}
            onRetry={refresh}
            isRetrying={busy}
          />
        </div>
      )}

      {!data && !error && <OverviewLoading />}

      {data && (
        <div className='flex min-w-0 flex-col gap-5' aria-busy={busy}>
          <div
            role='status'
            aria-live='polite'
            className='flex flex-col gap-1 text-xs sm:flex-row sm:flex-wrap sm:justify-between sm:gap-3'
          >
            <p>
              {dateLabel(data.start_date)} – {dateLabel(data.end_date)} ·
              Africa/Lagos · Today is partial
            </p>
            <p>
              {`Updated ${new Intl.DateTimeFormat('en-NG', { timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(new Date(data.generated_at))}`}
            </p>
          </div>
          <OverviewMetrics metrics={data.metrics} />
          <OverviewStock attention={data.attention} access={access} />
          <div className='grid min-w-0 items-stretch gap-5 xl:grid-cols-4'>
            <div className='min-w-0 xl:col-span-3'>
              <OverviewTrend data={data} />
            </div>
            <OverviewProducts
              products={data.top_products}
              canEdit={access?.role === 'super_admin' || Boolean(access?.permissions.includes('products.edit'))}
            />

            <div className='min-w-0 xl:col-span-3'>
              <OverviewOrders orders={data.recent_orders} canView={canOpenAdminPage(access, '/admin/orders')} />
            </div>
            <OverviewAttention attention={data.attention} access={access} />
          </div>
          {dates && (
            <section className='grid min-w-0 gap-3' aria-label='Collections for the selected period'>
              <h2 className='font-semibold'>Gross collections by channel</h2>
              {collections.error ? (
                <ApiFeedback
                  error
                  message={collections.error.message}
                  onRetry={() => void collections.mutate().catch(() => undefined)}
                  isRetrying={collections.isValidating}
                />
              ) : collections.data?.data ? (
                <ChannelResults rows={collections.data.data} />
              ) : <p role='status' className='text-sm'>Loading collections…</p>}
            </section>
          )}
        </div>
      )}
    </section>
  )
}
