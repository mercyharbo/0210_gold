'use client'

import { useEffect } from 'react'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { adminOrderKey, checkablePayment, nextOrderStep, relatedAdminOrderRead } from '@/lib/commerce/admin-order-detail'
import { useStoreAdminOrderDetail } from '@/stores/hooks/use-admin-order-detail'
import { useToast } from '@/stores/hooks/use-toast'
import type { AdminOrder } from '@/types/admin-orders'
import { OrderDispatchDialog } from './order-dispatch-dialog'
import { adminOrderSchema } from '@/lib/validations/admin-orders'

export function OrderDetailActions({ order }: { order: AdminOrder }) {
  const { execute, loading } = useApiRequest<AdminOrder>()
  const { mutate, cache } = useSWRConfig()
  const { dialog, openDialog, closeDialog } = useStoreAdminOrderDetail()
  const { toast } = useToast()
  const next = nextOrderStep(order)
  const payment = checkablePayment(order)
  const confirmationOpen = next && dialog?.orderId === order.id && dialog.action === next.status && next.status !== 'shipped'

  useEffect(() => () => closeDialog(), [order.id, closeDialog])

  async function submit(action: 'fulfilment' | 'payment') {
    if (loading || (action === 'fulfilment' && (!next || next.status === 'shipped')) || (action === 'payment' && !payment)) return
    let result
    try {
      result = action === 'payment' && payment
        ? await execute('post', `/admin/payment-attempts/${encodeURIComponent(payment.id)}/reconcile`)
        : await execute('post', `/admin/orders/${encodeURIComponent(order.id)}/fulfilment-transitions`, { status: next?.status })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Unable to update the order.', 'failure')
      if (error instanceof ApiError && error.status === 409) {
        void mutate(adminOrderKey(order.id)).catch(() => undefined)
      }
      return
    }
    closeDialog()
    toast(result.message || 'Order updated.', 'success')
    try {
      await mutate(adminOrderKey(order.id), { ...result, data: adminOrderSchema.parse(result.data) }, false)
      await mutate(relatedAdminOrderRead)
      for (const key of cache.keys()) {
        if (relatedAdminOrderRead(key) && cache.get(key)?.error) throw new Error('Refresh failed')
      }
    } catch {
      toast('The action succeeded, but refreshing the order views failed. Refresh to see the latest information.', 'warning')
      void mutate(adminOrderKey(order.id)).catch(() => undefined)
    }
  }

  return (
    <div className='flex flex-wrap items-center justify-between gap-3'>
      {next ? (
        <Button disabled={loading} className='h-10 rounded-md' onClick={() => openDialog(order.id, next.status)}>{next.label}</Button>
      ) : <p className='text-sm'>{order.status === 'paid' ? 'Delivery is complete.' : 'Delivery actions require confirmed payment.'}</p>}
      {payment && <Button variant='outline' disabled={loading} className='h-10 rounded-md' onClick={() => { void submit('payment') }}>{loading ? 'Checking payment…' : 'Check payment'}</Button>}
      <ConfirmDialog
        isOpen={Boolean(confirmationOpen)}
        onOpenChange={(open) => { if (!open && !loading) closeDialog() }}
        title={next?.label ?? 'Update order'}
        description={next?.status === 'delivered' ? 'Confirm that this order has been delivered to the customer.' : 'Confirm that preparation of this paid order is starting.'}
        confirmText={next?.label}
        variant='default'
        isPending={loading}
        onConfirm={() => { void submit('fulfilment') }}
      />
      <OrderDispatchDialog key={order.id} order={order} />
    </div>
  )
}
