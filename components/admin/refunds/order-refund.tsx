'use client'

import Link from 'next/link'
import { useSWRConfig } from 'swr'
import { z } from 'zod'
import { OrderDetailLoading } from '@/components/admin/orders/order-detail-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAdminOrder, useAdminRefund } from '@/hooks/use-admin-endpoint'
import { adminOrderDate, relatedAdminOrderRead } from '@/lib/commerce/admin-order-detail'
import { formatServerMoney } from '@/lib/commerce/money'
import { refundLabels } from '@/lib/commerce/order-workflow'
import { matchesOrder, type Refund } from '@/lib/validations/admin-refund'
import { RefundActions } from './refund-actions'
import { RefundHistory } from './refund-history'

const guidance = {
  requested: 'The order was declined. The full refund is awaiting submission.',
  submitting: 'Submission is awaiting verification. Check the existing attempt before taking further action.',
  processing: 'Bachs is processing the refund. Check its status for confirmation.',
  failed: 'Bachs reported a failure. Review the failed attempt before requesting another refund.',
  confirmed: 'Bachs confirmed the full refund. The original payment remains recorded as paid.',
  manual: 'Bank transfer repayment requires independent verification. Keep this case open for follow-up.',
  review: 'Check this case with Bachs before taking any further action. Do not submit a second refund.',
} satisfies Record<Refund['status'], string>

export function OrderRefund({ orderId }: { orderId: string }) {
  const valid = z.uuid().safeParse(orderId).success
  const orderRead = useAdminOrder(valid ? orderId : null)
  const order = orderRead.data?.data
  const eligible = valid && order?.id === orderId && order.acceptance_status === 'declined' && order.refund_status
  const refundRead = useAdminRefund(eligible ? orderId : null)
  const { mutate, cache } = useSWRConfig()

  const refund = refundRead.data?.data
  const error = orderRead.error || refundRead.error
  const denied = [orderRead.error, refundRead.error].find(issue => issue && [401, 403, 404].includes(issue.status))
  const busy = orderRead.isValidating || refundRead.isValidating

  async function refresh(saved?: Refund) {
    const update = saved
      ? refundRead.mutate({ success: true, status: 200, data: saved }, false)
      : refundRead.mutate()
    const [latest, current] = await Promise.all([orderRead.mutate(), update, mutate(relatedAdminOrderRead)])
    if (!latest?.data || !current?.data || latest.data.refund_status !== current.data.status) {
      throw new Error('Refund refresh failed')
    }
    for (const key of cache.keys()) {
      if (relatedAdminOrderRead(key) && cache.get(key)?.error) throw new Error('List refresh failed')
    }
  }

  function retry() {
    void refresh().catch(() => undefined)
  }

  if (!valid) return <ApiFeedback error message='Invalid order reference.' />
  if (denied) return <ApiFeedback error message={denied.message} />
  if (!order || !eligible || refund?.order_id !== orderId) {
    if (error) return <ApiFeedback error message={error.message} onRetry={retry} />
    if (busy || orderRead.isLoading || refundRead.isLoading) return <OrderDetailLoading />
    return (
      <div className='flex flex-col gap-4'>
        <Link href={`/admin/orders/${orderId}`} className='text-sm underline'>Back to order</Link>
        <ApiFeedback message='No matching refund case available.' onRetry={retry} />
      </div>
    )
  }

  const consistent = matchesOrder(order, refund) && order.refund_status === refund.status

  return (
    <section className='flex min-w-0 flex-col gap-6 print:hidden'>
      <header className='flex flex-col gap-3'>
        <nav aria-label='Refund navigation' className='flex flex-wrap gap-4 text-sm underline-offset-4'>
          <Link href='/admin/refunds' className='underline'>All refunds</Link>
          <Link href={`/admin/orders/${orderId}`} className='underline'>View order</Link>
        </nav>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <h1 className='text-2xl font-semibold'>Refund management</h1>
          <Button variant='outline' className='h-10' disabled={busy} onClick={retry}>
            {busy ? 'Refreshing…' : 'Refresh records'}
          </Button>
        </div>
        <p className='text-sm wrap-anywhere'>Order {orderId}</p>
        <p className='text-sm font-medium'>Bachs sandbox · No live funds will move.</p>
      </header>
      {error && <ApiFeedback error message={error.message} onRetry={retry} isRetrying={busy} />}
      {!consistent && !busy && !error && (
        <ApiFeedback error message='The order and refund records differ. Refresh both before continuing.' onRetry={retry} />
      )}
      <div className='grid min-w-0 items-start gap-8 lg:grid-cols-3'>
        <section className='flex min-w-0 flex-col gap-5 rounded-lg border p-5 wrap-anywhere lg:col-span-2'>
          <h2 className='text-lg font-semibold'>Refund · {refundLabels[refund.status]}</h2>
          <dl className='grid min-w-0 gap-4 text-sm sm:grid-cols-2'>
            <div>
              <dt className='text-muted-foreground'>Full amount including delivery</dt>
              <dd className='text-xl font-semibold tabular-nums'>{formatServerMoney(refund.amount)}</dd>
            </div>
            <div>
              <dt className='text-muted-foreground'>Last updated (Lagos)</dt>
              <dd><time dateTime={refund.updated_at}>{adminOrderDate(refund.updated_at)}</time></dd>
            </div>
            {refund.attempt_id && <div><dt className='text-muted-foreground'>Attempt ID</dt><dd>{refund.attempt_id}</dd></div>}
            {refund.provider_id && <div><dt className='text-muted-foreground'>Bachs refund ID</dt><dd>{refund.provider_id}</dd></div>}
          </dl>
          <p role='status' className='text-sm'>{guidance[refund.status]}</p>
          {consistent && (
            <RefundActions
              key={`${refund.status}-${refund.attempt_id}-${refund.provider_id}`}
              order={order}
              refund={refund}
              disabled={Boolean(error || busy)}
              refresh={refresh}
            />
          )}
        </section>
        <RefundHistory order={order} />
      </div>
    </section>
  )
}
