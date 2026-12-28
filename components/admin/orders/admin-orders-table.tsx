import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatServerMoney } from '@/lib/commerce/money'
import { accountOrderStatus, fulfilmentLabels } from '@/lib/commerce/account-orders'
import type { AdminOrder } from '@/types/admin-orders'
import { workflowSummary } from '@/lib/commerce/order-workflow'
import { OrderRowActions } from './order-row-actions'

const placed = new Intl.DateTimeFormat('en-NG', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos',
})

export function AdminOrdersTable({ orders }: { orders: AdminOrder[] }) {
  return (
    <Table aria-label='Customer orders' className='block w-full table-fixed @5xl:table'>
      <TableHeader className='hidden bg-gray-50 @5xl:table-header-group'>
        <TableRow>
          <TableHead scope='col' className='px-4'>Order</TableHead>
          <TableHead scope='col' className='px-4'>Customer</TableHead>
          <TableHead scope='col' className='px-4'>Payment and total</TableHead>
          <TableHead scope='col' className='px-4'>Order progress</TableHead>
          <TableHead scope='col' className='w-16'><span className='sr-only'>Actions</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className='block @5xl:table-row-group'>
        {orders.map(order => {
          const payment = accountOrderStatus(order)
          const workflow = workflowSummary(order)

          return (
            <TableRow
              key={order.id}
              className='relative grid gap-4 p-4 wrap-anywhere @lg:grid-cols-2 @5xl:table-row @5xl:p-0'
            >
              <TableCell className='min-w-0 p-0 pr-10 whitespace-normal @5xl:p-4'>
                <div className='grid gap-1'>
                  <span className='font-medium'>{order.id}</span>
                  <time className='text-xs text-muted-foreground' dateTime={order.created_at}>
                    {placed.format(new Date(order.created_at))} WAT
                  </time>
                </div>
              </TableCell>
              <TableCell className='min-w-0 p-0 whitespace-normal @lg:pr-10 @5xl:p-4'>
                <div className='grid gap-1'>
                  <span className='font-medium'>{order.shipping.name}</span>
                  <span className='text-xs'>{order.customer_email}</span>
                  <span className='text-xs text-muted-foreground'>
                    {order.checkout_type === 'guest' ? 'Guest checkout' : 'Account checkout'}
                  </span>
                </div>
              </TableCell>
              <TableCell className='min-w-0 p-0 whitespace-normal @5xl:p-4'>
                <div className='flex flex-col items-start gap-2'>
                  <span className='font-medium tabular-nums'>{formatServerMoney(order.total)}</span>
                  <StatusBadge status={order.status} label={payment.label} tone={payment.tone} />
                  {workflow.refund && <span>Refund · {workflow.refund}</span>}
                </div>
              </TableCell>
              <TableCell className='min-w-0 p-0 whitespace-normal @5xl:p-4'>
                <div className='flex flex-col items-start gap-2'>
                  <span>Acceptance · {workflow.decision}</span>
                  {workflow.supplier && <span>Procurement · {workflow.supplier}</span>}
                  {workflow.canFulfil && (
                    <StatusBadge status={order.fulfilment_status} label={fulfilmentLabels[order.fulfilment_status]} />
                  )}
                </div>
              </TableCell>
              <TableCell className='absolute top-3 right-3 p-0 text-right @5xl:static @5xl:p-4'>
                <OrderRowActions reference={order.id} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
