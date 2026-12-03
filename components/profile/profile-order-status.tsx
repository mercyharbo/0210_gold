import { accountOrderStatus, fulfilmentLabels } from '@/lib/commerce/account-orders'
import type { AccountOrder } from '@/types/account'

export function ProfileOrderStatus({ order }: { order: AccountOrder }) {
  const status = accountOrderStatus(order)
  const tone = status.tone === 'success'
    ? 'border-success/30 bg-success/10 text-success'
    : status.tone === 'warning'
      ? 'border-warning/30 bg-warning/10 text-warning'
      : 'border-destructive/30 bg-destructive/10 text-destructive'

  return (
    <div className='flex flex-wrap items-center gap-2 text-xs font-medium'>
      <span className={`rounded-full border px-2.5 py-1 ${tone}`}>{status.label}</span>
      {order.status === 'paid' && (
        <span className='rounded-full border border-gray-200 px-2.5 py-1'>
          {fulfilmentLabels[order.fulfilment_status]}
        </span>
      )}
    </div>
  )
}
