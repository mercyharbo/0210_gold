import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { accountOrderStatus, formatOrderDate, fulfilmentLabels } from '@/lib/commerce/account-orders'
import { formatServerMoney } from '@/lib/commerce/money'
import type { CustomerOrderRow } from '@/types/admin-customers'
import { OrderItemImage } from '../orders/order-item-image'

function OrderLink({ order }: { order: CustomerOrderRow }) {
  const [first] = order.items
  const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <Link
      href={`/admin/orders/${encodeURIComponent(order.id)}`}
      className='group flex min-h-11 min-w-0 items-center gap-3 rounded-md focus-visible:outline-2'
    >
      {first && (
        <span aria-hidden='true' className='shrink-0 [&>*]:size-12'>
          <OrderItemImage url={first.image_url} alt={first.image_alt} name={first.name} />
        </span>
      )}
      <span className='flex min-w-0 flex-col gap-1'>
        <span className='font-medium wrap-anywhere underline-offset-4 group-hover:underline'>
          {first?.name || 'View order'}
          <ArrowUpRight aria-hidden='true' className='inline size-4 align-text-bottom' />
        </span>
        <span className='flex flex-wrap gap-x-2 text-xs text-foreground/75'>
          {quantity > 0 && <span>{quantity} {quantity === 1 ? 'item' : 'items'}</span>}
          <span className='break-all'>
            <span className='sr-only'>Order reference </span>
            {order.id}
          </span>
        </span>
      </span>
    </Link>
  )
}

function Payment({ order }: { order: CustomerOrderRow }) {
  const payment = accountOrderStatus(order)

  return <StatusBadge status={order.status} label={payment.label} tone={payment.tone} />
}

function Delivery({ order }: { order: CustomerOrderRow }) {
  if (order.status !== 'paid') {
    return <span className='text-foreground/75'>Not started</span>
  }

  return fulfilmentLabels[order.fulfilment_status]
}

function OrderRow({ order }: { order: CustomerOrderRow }) {
  const date = <time dateTime={order.created_at}>{formatOrderDate(order.created_at)}</time>
  const amount = formatServerMoney(order.total)

  return (
    <TableRow className='focus-within:bg-muted/40'>
      <TableCell className='px-0 py-4 whitespace-normal @4xl:px-3'>
        <OrderLink order={order} />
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
      <TableCell className='hidden px-3 @4xl:table-cell'>{date}</TableCell>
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

export function CustomerOrderTable({ orders }: { orders: CustomerOrderRow[] }) {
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
        {orders.map((order) => <OrderRow key={order.id} order={order} />)}
      </TableBody>
    </Table>
  )
}
