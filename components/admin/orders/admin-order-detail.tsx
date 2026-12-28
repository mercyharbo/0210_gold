'use client'

import { BrandLogo } from '@/components/brand-logo'
import Link from 'next/link'
import { ArrowLeft, Copy, RefreshCw } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { StatusBadge } from '@/components/ui/status-badge'
import { useAdminOrder } from '@/hooks/use-admin-endpoint'
import { accountOrderStatus, fulfilmentLabels } from '@/lib/commerce/account-orders'
import { workflowSummary } from '@/lib/commerce/order-workflow'
import { adminOrderDate } from '@/lib/commerce/admin-order-detail'
import { useToast } from '@/stores/hooks/use-toast'
import { OrderDetailLoading } from './order-detail-loading'
import { OrderDetailProgress } from './order-detail-progress'
import { OrderDetailItems } from './order-detail-items'
import { OrderDetailCustomer } from './order-detail-customer'
import { OrderDetailPayment } from './order-detail-payment'
import { OrderDetailHistory } from './order-detail-history'
import { OrderDetailActions } from './order-detail-actions'

export function AdminOrderDetail({ orderId }: { orderId: string }) {
  const valid = z.uuid().safeParse(orderId).success
  const { data, error, isLoading, mutate } = useAdminOrder(valid ? orderId : null)
  const { toast } = useToast()
  const unavailable = error && [401, 403, 404].includes(error.status)
  const order = valid && !unavailable && data?.data?.id === orderId ? data.data : undefined
  const status = order ? accountOrderStatus(order) : null

  function refresh() {
    void mutate().catch(() => undefined)
  }

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(orderId)
      toast('Order reference copied.', 'success')
    } catch {
      toast('Unable to copy. Select and copy the reference instead.', 'failure')
    }
  }

  if (isLoading && !order && !error) return <OrderDetailLoading />

  return (
    <section aria-label='Order details' className='flex min-w-0 flex-col gap-8'>
      <Link href='/admin/orders' className='flex w-fit items-center gap-2 rounded-sm text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'>
        <ArrowLeft aria-hidden='true' className='size-4' />Back to orders
      </Link>
      {!valid && <ApiFeedback message='This order reference is invalid.' />}
      {error && <ApiFeedback error message={error.status === 404 ? 'This order could not be found.' : error.message} onRetry={error.status === 404 ? undefined : refresh} />}
      {valid && !order && !error && !isLoading && <ApiFeedback message='Order details are unavailable.' onRetry={refresh} />}
      {order && status && (
        <>
          <BrandLogo variant='print' alt='0210 Gold' className='hidden h-auto w-28 print:block' />
          <header className='flex min-w-0 flex-col gap-4'>
            <div className='flex flex-wrap items-start justify-between gap-4'>
              <div className='flex min-w-0 flex-col gap-3'>
                <h1 className='text-2xl font-semibold wrap-anywhere'>Order {order.id}</h1>
                <div className='flex flex-wrap gap-2'>
                  <StatusBadge status={order.status} label={status.label} tone={status.tone} />
                  {workflowSummary(order).canFulfil && <StatusBadge status={order.fulfilment_status} label={fulfilmentLabels[order.fulfilment_status]} tone='neutral' />}
                </div>
              </div>
              <div className='flex flex-wrap gap-2'>
                <Button variant='outline' className='h-10 rounded-md' onClick={() => { void copyReference() }}><Copy aria-hidden='true' />Copy reference</Button>
                <Button variant='outline' className='h-10 rounded-md' onClick={refresh}><RefreshCw aria-hidden='true' />Refresh</Button>
              </div>
            </div>
            <p className='text-sm wrap-anywhere'>Placed <time dateTime={order.created_at}>{adminOrderDate(order.created_at)}</time> · {order.shipping.name} · {order.checkout_type === 'guest' ? 'Guest checkout' : 'Account checkout'}</p>
          </header>
          <div className='grid min-w-0 items-start gap-8 lg:grid-cols-3'>
            <div className='flex min-w-0 flex-col gap-6 lg:col-span-2'>
              <OrderDetailProgress order={order} />
              {!error && <OrderDetailActions key={order.id} order={order} />}
              <div className='flex min-w-0 flex-col'>
                <OrderDetailItems order={order} />
                <OrderDetailPayment order={order} />
                <OrderDetailHistory order={order} />
              </div>
            </div>
            <OrderDetailCustomer order={order} />
          </div>
        </>
      )}
    </section>
  )
}
