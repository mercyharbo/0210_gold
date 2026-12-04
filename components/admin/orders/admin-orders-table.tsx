import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatusBadge } from '@/components/ui/status-badge'
import { formatServerMoney } from '@/lib/commerce/money'
import { accountOrderStatus, fulfilmentLabels } from '@/lib/commerce/account-orders'
import type { AdminOrder } from '@/types/admin-orders'
import { OrderRowActions } from './order-row-actions'

export function AdminOrdersTable({ orders }: { orders: AdminOrder[] }) {
  return (
    <Table className='min-w-5xl'>
      <TableHeader className='bg-gray-50'>
        <TableRow>
          {['Order reference', 'Customer', 'Date placed', 'Checkout', 'Payment status', 'Delivery status', 'Total'].map((label) => (
            <TableHead key={label} className='h-11 px-4'>{label}</TableHead>
          ))}
          <TableHead><span className='sr-only'>Actions</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => {
          const payment = accountOrderStatus(order)

          return (
            <TableRow key={order.id}>
              <TableCell className='max-w-48 px-4 py-5 whitespace-normal wrap-anywhere'>{order.id}</TableCell>
              <TableCell className='max-w-56 px-4 whitespace-normal wrap-anywhere'>
                <div className='flex flex-col gap-1'>
                  <span className='font-medium'>{order.shipping.name}</span>
                  <span className='text-xs'>{order.customer_email}</span>
                </div>
              </TableCell>
              <TableCell className='px-4'>
                <time dateTime={order.created_at}>
                  {new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(new Date(order.created_at))}
                </time>
              </TableCell>
              <TableCell className='px-4'>{order.checkout_type === 'guest' ? 'Guest' : 'Account'}</TableCell>
              <TableCell className='px-4'><StatusBadge status={order.status} label={payment.label} tone={payment.tone} /></TableCell>
              <TableCell className='px-4'>
                {order.status === 'paid'
                  ? <StatusBadge status={order.fulfilment_status} label={fulfilmentLabels[order.fulfilment_status]} />
                  : <span aria-label='Delivery has not started'>—</span>}
              </TableCell>
              <TableCell className='px-4 font-medium tabular-nums'>{formatServerMoney(order.total)}</TableCell>
              <TableCell className='px-4 text-right'><OrderRowActions reference={order.id} /></TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
