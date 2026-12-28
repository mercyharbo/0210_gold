'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { useSWRConfig } from 'swr'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { SaleBreakdown } from '@/components/admin/record-sale/sale-summary'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAdminAccess, useAdminSaleDetail } from '@/hooks/use-admin-endpoint'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { affectedBySale } from '@/lib/admin/sale-detail'
import { channels, statuses } from '@/lib/admin/sale-history'
import { wat } from '@/lib/pricing/gold-pricing'
import { useToast } from '@/stores/hooks/use-toast'
import { ClosureRecord, PaymentHistory } from './payment-history'
import { SaleActions } from './sale-actions'
import { SaleDetailLoading } from './sale-detail-loading'

export function ExternalSaleDetail({ id }: { id: string }) {
  const [page, setPage] = useState(1)
  const { mutate } = useSWRConfig()
  const { toast } = useToast()
  const access = useAdminAccess()
  const grants = access.error ? undefined : access.data?.data
  const allowed = canOpenAdminPage(grants, '/admin/inventory/sales')
  const request = useAdminSaleDetail(allowed ? id : null, page)
  const error = access.error ?? request.error
  const denied = !allowed || error?.status === 401 || error?.status === 403 || error?.status === 404
  const data = !denied && request.data?.data?.sale.id === id ? request.data.data : undefined
  const mismatch = !denied && !!request.data && !data
  const sale = data?.sale
  const seller = canOpenAdminPage(grants, '/admin/inventory/record-sale')
  const customer = seller && !error ? sale?.customer : null
  const closed = sale?.status === 'cancelled' || sale?.status === 'returned'

  function refresh() {
    const read = access.error ? access : request
    void read.mutate().catch(() => undefined)
  }

  async function afterSave(restocked: boolean) {
    try {
      const [response] = await Promise.all([
        request.mutate(),
        mutate(key => affectedBySale(key, id, page, restocked), undefined, { revalidate: true }),
      ])
      if (!response?.data) throw new Error('Missing sale')
      setPage(1)
    } catch {
      toast('Change saved. Refresh the sale before recording anything else.', 'warning')
    }
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <Button asChild variant='outline' className='h-10'>
          <Link href='/admin/inventory/sales'><ArrowLeft aria-hidden='true' />External sales</Link>
        </Button>
        <Button variant='outline' className='h-10' disabled={request.isValidating} onClick={refresh}>
          <RefreshCw aria-hidden='true' />Refresh
        </Button>
      </div>
      <AdminPageHeader title='Sale details' />
      <ApiFeedback
        error
        message={error?.message ?? (mismatch ? 'Unable to verify this sale. Refresh to try again.' : undefined)}
        onRetry={refresh}
        isRetrying={request.isValidating}
      />
      {!error && !data && (access.isLoading || request.isLoading) && <SaleDetailLoading />}
      {data && sale && (
        <div className='grid min-w-0 items-start gap-5 @5xl:grid-cols-3'>
          <div className='grid min-w-0 gap-5 @5xl:col-span-2'>
            <section className='grid min-w-0 gap-4 rounded-xl border p-4 text-sm sm:p-5'>
              <div className='grid min-w-0 gap-1 wrap-anywhere'>
                <h2 className='text-base font-medium'>{sale.reference}</h2>
                <p>{channels[sale.channel]} · {wat(sale.created_at)}</p>
                <p className='font-medium text-primary'>{statuses[sale.status]}</p>
              </div>
              {error && <p role='status'>These details may be outdated. Refresh to continue.</p>}
              <SaleBreakdown sale={sale} />
            </section>
            <PaymentHistory payments={data.payments} busy={request.isValidating} onPageChange={setPage} />
          </div>
          <aside className='grid min-w-0 gap-5'>
            {customer && (
              <section className='grid gap-2 rounded-xl border p-5 text-sm wrap-anywhere'>
                <h2 className='text-base font-medium'>Customer</h2>
                {customer.name && <p>{customer.name}</p>}
                {customer.phone && <p>{customer.phone}</p>}
                {customer.email && <p>{customer.email}</p>}
              </section>
            )}
            {closed && <ClosureRecord closure={data.closure} />}
            {seller && (
              <SaleActions
                sale={sale}
                disabled={!!error || request.isValidating}
                onSaved={afterSave}
                refresh={refresh}
              />
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
