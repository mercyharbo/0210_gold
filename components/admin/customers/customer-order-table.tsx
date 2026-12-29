import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { adminOrderDate } from '@/lib/commerce/admin-order-detail'
import { workflowSummary } from '@/lib/commerce/order-workflow'
import { accountOrderStatus, fulfilmentLabels } from '@/lib/commerce/account-orders'
import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminOrder } from '@/types/admin-orders'
import { CustomerOrderActivity } from './customer-order-activity'
import { OrderItemImage } from '../orders/order-item-image'

type OrderProps = { order: AdminOrder; canOpenOrder: boolean }

function OrderLink({ order, canOpenOrder }: OrderProps) {
  const [first] = order.items
  const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0)

  const content = (
    <span className='flex min-h-11 min-w-0 items-center gap-3'>
      {first && (
        <span aria-hidden='true' className='shrink-0 [&>*]:size-12'>
          <OrderItemImage url={first.image_url} alt={first.image_alt} name={first.name} />
        </span>
      )}
      <span className='flex min-w-0 flex-col gap-1'>
        <span className='font-medium wrap-anywhere underline-offset-4 group-hover:underline'>
          {first?.name || (canOpenOrder ? 'View order' : 'Order')}
          {canOpenOrder && <ArrowUpRight aria-hidden='true' className='inline size-4 align-text-bottom' />}
        </span>
        <span className='flex flex-wrap gap-x-2 text-xs text-foreground/75'>
          {quantity > 0 && <span>{quantity} {quantity === 1 ? 'item' : 'items'}</span>}
          <span className='break-all'>
            <span className='sr-only'>Order reference </span>
            {order.id}
          </span>
        </span>
      </span>
    </span>
  )

  if (!canOpenOrder) {
    return content
  }

  return (
    <Link
      href={`/admin/orders/${encodeURIComponent(order.id)}`}
      className='group block rounded-md focus-visible:outline-2'
    >
      {content}
    </Link>
  )
}

function Payment({ order }: { order: AdminOrder }) {
  const payment = accountOrderStatus(order)

  const { decision, refund } = workflowSummary(order)

  return (
    <div className='flex flex-col items-end gap-1 text-xs @4xl:items-start'>
      <StatusBadge status={order.status} label={payment.label} tone={payment.tone} />
      {order.status === 'paid' && order.acceptance_status !== 'not_required' && <span>{decision}</span>}
      {refund && <span>Refund · {refund}</span>}
    </div>
  )
}

function Delivery({ order }: { order: AdminOrder }) {
  if (!workflowSummary(order).canFulfil) {
    return <span className='text-foreground/75'>Not started</span>
  }

  return fulfilmentLabels[order.fulfilment_status]
}

function OrderRow({ order, canOpenOrder }: OrderProps) {
  const date = <time dateTime={order.created_at}>{adminOrderDate(order.created_at)} WAT</time>
  const amount = formatServerMoney(order.total)

  return (
    <TableRow className='focus-within:bg-muted/40'>
      <TableCell className='px-0 py-4 whitespace-normal @4xl:px-3'>
        <OrderLink order={order} canOpenOrder={canOpenOrder} />
        <CustomerOrderActivity order={order} />
        <dl className='grid gap-2 pt-3 text-xs @4xl:hidden'>
          <div className='flex flex-wrap items-baseline justify-between gap-2'>
            <dt>Date placed</dt>
            <dd>{date}</dd>
          </div>
          <div className='flex flex-wrap items-baseline justify-between gap-2'>
            <dt>Order total</dt>
            <dd className='text-sm font-semibold tabular-nums wrap-anywhere'>{amount}</dd>
          </div>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <dt>Payment</dt>
            <dd><Payment order={order} /></dd>
          </div>
          <div className='flex flex-wrap justify-between gap-2'>
            <dt>Delivery</dt>
            <dd><Delivery order={order} /></dd>
          </div>
        </dl>
      </TableCell>
      <TableCell className='hidden px-3 whitespace-normal @4xl:table-cell'>{date}</TableCell>
      <TableCell className='hidden px-3 whitespace-normal @4xl:table-cell'>
        <Payment order={order} />
      </TableCell>
      <TableCell className='hidden px-3 whitespace-normal @4xl:table-cell'>
        <Delivery order={order} />
      </TableCell>
      <TableCell className='hidden px-3 text-right font-medium whitespace-normal tabular-nums wrap-anywhere @4xl:table-cell'>
        {amount}
      </TableCell>
    </TableRow>
  )
}

export function CustomerOrderTable({ orders, canOpenOrder }: { orders: AdminOrder[]; canOpenOrder: boolean }) {
  return (
    <Table aria-label='Account orders' className='table-fixed @4xl:table-auto'>
      <TableHeader className='hidden bg-muted/60 @4xl:table-header-group'>
        <TableRow>
          <TableHead scope='col' className='w-1/3 px-3 text-foreground/75'>Order</TableHead>
          <TableHead scope='col' className='px-3 text-foreground/75'>Placed</TableHead>
          <TableHead scope='col' className='px-3 text-foreground/75'>Payment</TableHead>
          <TableHead scope='col' className='px-3 text-foreground/75'>Delivery</TableHead>
          <TableHead scope='col' className='px-3 text-right text-foreground/75'>Total</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map(order => (
          <OrderRow key={order.id} order={order} canOpenOrder={canOpenOrder} />
        ))}
      </TableBody>
    </Table>
  )
}
