'use client'

import Link from 'next/link'
import { useSWRConfig } from 'swr'
import { z } from 'zod'
import { OrderDetailLoading } from '@/components/admin/orders/order-detail-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAdminOrder, useAdminProcurement } from '@/hooks/use-admin-endpoint'
import { nextMilestone } from '@/lib/admin/procurement'
import { relatedAdminOrderRead } from '@/lib/commerce/admin-order-detail'
import { procurementLabels } from '@/lib/commerce/order-workflow'
import type { Procurement } from '@/lib/validations/procurement'
import { LineSummary } from './inspection-line'
import { ProcurementForm } from './procurement-form'
import { ProcurementHistory } from './procurement-history'

export function SupplierProcurement({ orderId }: { orderId: string }) {
  const valid = z.uuid().safeParse(orderId).success
  const orderRead = useAdminOrder(valid ? orderId : null)
  const order = orderRead.data?.data
  const eligible = valid && order?.id === orderId && Boolean(order.procurement_status)
  const progress = useAdminProcurement(eligible ? orderId : null)
  const { mutate, cache } = useSWRConfig()

  const report = progress.data?.data
  const error = orderRead.error || progress.error
  const busy = orderRead.isValidating || progress.isValidating
  const denied = [orderRead.error, progress.error].find(issue => issue && [401, 403, 404].includes(issue.status))

  async function refresh(saved?: Procurement) {
    const update = saved
      ? progress.mutate({ success: true, status: 200, data: saved }, false)
      : progress.mutate()
    const [latest] = await Promise.all([orderRead.mutate(), update, mutate(relatedAdminOrderRead)])
    if (!latest?.data || (saved && latest.data.procurement_status !== saved.status)) throw new Error('Order refresh failed')
    for (const key of cache.keys()) {
      if (relatedAdminOrderRead(key) && cache.get(key)?.error) throw new Error('List refresh failed')
    }
  }

  function retry() {
    void refresh().catch(() => undefined)
  }

  if (!valid) return <ApiFeedback error message='Invalid order reference.' />
  if (denied) return <ApiFeedback error message={denied.message} />
  if (!order || order.id !== orderId || !eligible || report?.order_id !== orderId) {
    if (error) return <ApiFeedback error message={error.message} onRetry={retry} />
    if (busy || orderRead.isLoading || progress.isLoading) return <OrderDetailLoading />
    return (
      <div className='flex flex-col gap-4'>
        <Link href={`/admin/orders/${orderId}`} className='text-sm underline'>Back to order</Link>
        <ApiFeedback message='Supplier progress is unavailable for this order.' onRetry={retry} />
      </div>
    )
  }

  const action = nextMilestone(order, report)
  const mismatch = report.status !== order.procurement_status

  return (
    <section className='flex min-w-0 flex-col gap-6 print:hidden'>
      <header className='flex flex-col gap-3'>
        <Link href={`/admin/orders/${orderId}`} className='w-fit text-sm underline underline-offset-4'>Back to order</Link>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <h1 className='text-2xl font-semibold'>Supplier procurement</h1>
          <Button variant='outline' className='h-10' disabled={busy} onClick={retry}>
            {busy ? 'Refreshing…' : 'Refresh'}
          </Button>
        </div>
        <p className='text-sm wrap-anywhere'>Order {order.id} · {procurementLabels[report.status]}</p>
      </header>
      {error && <ApiFeedback error message={error.message} onRetry={retry} isRetrying={busy} />}
      {mismatch && !busy && !error && <ApiFeedback error message='Order and supplier progress differ. Refresh both before continuing.' onRetry={retry} />}
      {report.status === 'on_hold' && <ApiFeedback message='Dispatch is on hold. Resolve discrepancies and inspect every supplier item again.' />}
      <div className='grid min-w-0 items-start gap-8 lg:grid-cols-3'>
        <div className='flex min-w-0 flex-col gap-6 lg:col-span-2'>
          {action !== 'inspect' && (
            <section className='flex flex-col gap-4'>
              <h2 className='text-lg font-semibold'>Supplier items</h2>
              {report.lines.map(line => <LineSummary key={line.position} line={line} />)}
            </section>
          )}
          {action ? (
            <ProcurementForm
              key={report.history.length}
              report={report}
              action={action}
              disabled={Boolean(error || busy)}
              refresh={refresh}
            />
          ) : !mismatch && (
            <p className='text-sm'>
              {report.status === 'packaged'
                ? 'Packaging complete. View delivery progress on the order.'
                : 'This order is closed to supplier updates.'}
            </p>
          )}
        </div>
        <ProcurementHistory report={report} />
      </div>
    </section>
  )
}
