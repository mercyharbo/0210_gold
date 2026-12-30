import { accountOrderStatus, fulfilmentLabels } from '@/lib/commerce/account-orders'
import { orderConfirmation, refundProgress } from '@/lib/commerce/order-confirmation'
import type { AccountOrder } from '@/types/account'
import { StatusBadge } from '@/components/ui/status-badge'

export function ProfileOrderStatus({ order }: { order: AccountOrder }) {
  const status = accountOrderStatus(order)
  const paid = order.status === 'paid'
  const declined = paid && order.acceptance_status === 'declined'
  const { canTrack } = orderConfirmation(order)

  return (
    <div className='flex flex-wrap items-center gap-2 text-xs font-medium'>
      {declined ? (
        <>
          <StatusBadge status='declined' label='Order declined' tone='destructive' />
          <StatusBadge
            status={order.refund_status ?? 'pending'}
            label={refundProgress(order.refund_status).label}
            tone={order.refund_status === 'confirmed' ? 'success' : 'warning'}
          />
        </>
      ) : (
        <StatusBadge status={order.status} label={status.label} tone={status.tone} />
      )}
      {paid && order.acceptance_status === 'pending' && (
        <StatusBadge status='pending' label='Pending acceptance' tone='warning' />
      )}
      {canTrack && order.acceptance_status === 'accepted' && (
        <StatusBadge status='accepted' label='Order accepted' tone='neutral' />
      )}
      {canTrack && (
        <StatusBadge
          status={order.fulfilment_status}
          label={fulfilmentLabels[order.fulfilment_status]}
          tone={order.fulfilment_status === 'delivered' ? 'success' : 'neutral'}
        />
      )}
    </div>
  )
}
