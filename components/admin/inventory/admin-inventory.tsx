'use client'

import { Plus, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { AdminRecordPagination } from '@/components/admin/customer-review-shared'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAdminAccess, useAdminInventory } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { wat } from '@/lib/pricing/gold-pricing'
import { useStoreAdminInventory } from '@/stores/hooks/use-admin-inventory'
import type { InventoryPage } from '@/types/admin-inventory'
import { inventoryKey } from '@/lib/admin/inventory'
import { canAdjust } from '@/lib/admin/stock-adjustment'
import { AdjustmentSheet } from './adjustment-sheet'
import { InventoryLoading } from './inventory-loading'
import { InventorySummary } from './inventory-summary'
import { InventoryTable } from './inventory-table'
import { InventoryToolbar } from './inventory-toolbar'

function InventoryResults({ data, busy }: { data: InventoryPage; busy: boolean }) {
  const { filters, setPage } = useStoreAdminInventory()
  const filtered = Object.values(filters).some((value) => value.trim())

  if (!data.items.length) {
    const pastEnd = data.page > 1 && data.total > 0

    return (
      <div className='flex flex-col items-center gap-4 rounded-xl border p-8 text-center text-sm'>
        <p role='status'>
          {pastEnd ? 'This page is now empty.' : filtered ? 'No products match these filters.' : 'No products yet.'}
        </p>
        {pastEnd && <Button variant='outline' onClick={() => setPage(1)}>Go to first page</Button>}
      </div>
    )
  }

  return (
    <div className='flex min-w-0 flex-col gap-4' aria-busy={busy}>
      <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
        <p role='status' className='font-medium'>
          {data.total.toLocaleString('en-NG')} {data.total === 1 ? 'product' : 'products'}
        </p>
        <p className='text-muted-foreground'>
          Updated <time dateTime={data.as_of}>{wat(data.as_of)}</time>
        </p>
      </div>
      <InventoryTable items={data.items} />
      {data.total > data.page_size && (
        <AdminRecordPagination
          label='Inventory pages'
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          disabled={busy}
          onPageChange={setPage}
        />
      )}
    </div>
  )
}

export function AdminInventory() {
  const access = useAdminAccess()
  const { filters, page, adjustmentId } = useStoreAdminInventory()
  const search = useDebouncedValue(filters.q.trim())
  const query = filters.q.trim() ? search : ''
  const pending = query !== filters.q.trim()
  const { data, isValidating, error, mutate } = useAdminInventory({ ...filters, q: query }, page)
  const denied = error?.status === 401 || error?.status === 403
  const canRecord = !denied && !access.error && canOpenAdminPage(access.data?.data, '/admin/inventory/record-sale')
  const snapshot = denied || pending ? undefined : data?.data
  const busy = isValidating || pending

  function refresh() {
    void mutate().catch(() => undefined)
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <AdminPageHeader
          title='Inventory'
          description='Track owned pieces and checkout reservations separately from supplier availability.'
        />
        <div className='flex flex-wrap gap-2'>
          <Button variant='outline' className='h-10' disabled={busy} onClick={refresh}>
            <RefreshCw aria-hidden='true' />
            {busy ? 'Refreshing…' : 'Refresh'}
          </Button>
          {canRecord && (
            <Button asChild className='h-10'>
              <Link href='/admin/inventory/record-sale'>
                <Plus aria-hidden='true' />
                Record sale
              </Link>
            </Button>
          )}
        </div>
      </div>
      {!denied && (
        <>
          {(snapshot || busy) && <InventorySummary summary={snapshot?.summary} />}
          <InventoryToolbar categories={data?.data?.categories ?? []} />
        </>
      )}
      {error && snapshot && <p role='status' className='text-sm'>The last refresh failed. Counts may be outdated.</p>}
      {(!pending || denied) && (
        <ApiFeedback error message={error?.message} onRetry={refresh} isRetrying={busy} />
      )}
      {!denied && !snapshot && busy && <InventoryLoading contentOnly />}
      {snapshot && <InventoryResults data={snapshot} busy={busy} />}
      {adjustmentId && !denied && canAdjust(access.data?.data) && (
        <AdjustmentSheet
          key={adjustmentId}
          product={snapshot?.items.find(item => item.id === adjustmentId)}
          activeKey={inventoryKey({ ...filters, q: query }, page)}
          refresh={() => mutate()}
        />
      )}
    </div>
  )
}
