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
import { useAdminOverview } from '@/hooks/use-admin-endpoint'
import type { OverviewPeriod } from '@/types/admin-overview'
import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { OverviewAttention } from './overview-attention'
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
  const {
    data: response,
    error,
    isLoading,
    isValidating,
    mutate,
  } = useAdminOverview(period)
  const restricted = error?.status === 401 || error?.status === 403
  const data = restricted ? undefined : response?.data
  const busy = isLoading || isValidating

  function changePeriod(value: string) {
    if (value === '7d' || value === '30d' || value === '90d') {
      setPeriod(value)
    }
  }

  function refresh() {
    void mutate().catch(() => undefined)
  }

  return (
    <section
      aria-labelledby='overview-title'
      className='flex min-w-0 flex-col gap-6'
    >
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex flex-col gap-2'>
          <h1 id='overview-title' className='text-2xl font-semibold'>
            Overview
          </h1>
          <p className='text-sm'>
            Your store’s payments, orders and inventory at a glance.
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-3'>
          <Select value={period} onValueChange={changePeriod}>
            <SelectTrigger
              aria-label='Reporting period'
              size='lg'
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
            className='h-11 rounded-md'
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
          <div className='grid min-w-0 items-stretch gap-5 xl:grid-cols-4'>
            <div className='min-w-0 xl:col-span-3'>
              <OverviewTrend data={data} />
            </div>
            <OverviewProducts products={data.top_products} />

            <div className='min-w-0 xl:col-span-3'>
              <OverviewOrders orders={data.recent_orders} />
            </div>
            <OverviewAttention attention={data.attention} />
          </div>
        </div>
      )}
    </section>
  )
}
