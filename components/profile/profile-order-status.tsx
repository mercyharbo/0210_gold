import { accountOrderStatus, fulfilmentLabels } from '@/lib/commerce/account-orders'
import type { AccountOrder } from '@/types/account'
import { StatusBadge } from '@/components/ui/status-badge'

export function ProfileOrderStatus({ order }: { order: AccountOrder }) {
  const status = accountOrderStatus(order)

  return (
    <div className='flex flex-wrap items-center gap-2 text-xs font-medium'>
      <StatusBadge status={order.status} label={status.label} tone={status.tone} />
      {order.status === 'paid' && (
        <StatusBadge status={order.fulfilment_status} label={fulfilmentLabels[order.fulfilment_status]} tone='neutral' />
      )}
    </div>
  )
}
