'use client'

import Link from 'next/link'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { useEffect } from 'react'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { adminOrderKey, canDecide, checkablePayment, nextOrderStep, orderPermissions, paymentRelatedRead } from '@/lib/commerce/admin-order-detail'
import { useStoreAdminOrderDetail } from '@/stores/hooks/use-admin-order-detail'
import { useToast } from '@/stores/hooks/use-toast'
import type { AdminOrder } from '@/types/admin-orders'
import { OrderDispatchDialog } from './order-dispatch-dialog'
import { refreshAdminOrder } from '@/lib/commerce/refresh-admin-order'
import { useAdminAccess } from '@/hooks/use-admin-endpoint'
import { OrderDecision } from './order-decision'

export function OrderDetailActions({ order }: { order: AdminOrder }) {
  const access = useAdminAccess()
  const permissions = orderPermissions(access.error ? undefined : access.data?.data)
  const { execute, loading } = useApiRequest<AdminOrder>()
  const { mutate, cache } = useSWRConfig()
  const { dialog, openDialog, closeDialog } = useStoreAdminOrderDetail()
  const { toast } = useToast()
  const next = permissions.delivery ? nextOrderStep(order) : null
  const payment = permissions.payment ? checkablePayment(order) : null
  const refundPath = `/admin/orders/${order.id}/refund`
  const showRefund = order.acceptance_status === 'declined' && order.refund_status &&
    !access.error && canOpenAdminPage(access.data?.data, refundPath)
  const procurementPath = `/admin/orders/${order.id}/procurement`
  const showProcurement = order.procurement_status && !access.error && canOpenAdminPage(access.data?.data, procurementPath)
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
      await refreshAdminOrder({ mutate, cache }, order.id, result, action === 'payment' ? paymentRelatedRead : undefined)
    } catch {
      toast('The action succeeded, but refreshing the order views failed. Refresh to see the latest information.', 'warning')
      void mutate(adminOrderKey(order.id)).catch(() => undefined)
    }
  }

  if (canDecide(order) && permissions.delivery) return <OrderDecision order={order} />
  if (!next && !payment && !showProcurement && !showRefund) return null

  return (
    <div className='flex flex-wrap items-center justify-between gap-3 print:hidden'>
      {showRefund && (
        <Button asChild variant='outline' className='h-10 rounded-md'>
          <Link href={refundPath}>Refund management</Link>
        </Button>
      )}
      {showProcurement && (
        <Button asChild variant='outline' className='h-10 rounded-md'>
          <Link href={procurementPath}>Supplier procurement</Link>
        </Button>
      )}
      {next && (
        <Button disabled={loading} className='h-10 rounded-md' onClick={() => openDialog(order.id, next.status)}>{next.label}</Button>
      )}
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
      {next?.status === 'shipped' && <OrderDispatchDialog key={order.id} order={order} />}
    </div>
  )
}
