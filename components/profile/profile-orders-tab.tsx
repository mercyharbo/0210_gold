'use client'

import { useState } from 'react'
import { Package } from 'lucide-react'
import Link from '@/components/storefront/navigation-link'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useAccountOrders } from '@/hooks/use-account-endpoint'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import { formatServerMoney } from '@/lib/commerce/money'
import { ProfileOrderDetailsSheet } from './profile-order-details-sheet'
import { ProfileOrderLink } from './profile-order-link'
import { ProfileOrderStatus } from './profile-order-status'
import { ProfileOrdersLoading } from './profile-orders-loading'

export function ProfileOrdersTab() {
  const [page, setPage] = useState(1)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const { data, error, isLoading, isValidating, mutate } = useAccountOrders(page)

  const accessDenied = error && [401, 403, 404].includes(error.status)
  const orderResults = accessDenied ? undefined : data?.data
  const pageCount = orderResults ? Math.ceil(orderResults.total / orderResults.page_size) : 0
  const selectedOrder = orderResults?.items.find((order) => order.id === selectedOrderId)

  async function refreshOrders() {
    try {
      await mutate()
    } catch {
      // The read hook exposes failures to ApiFeedback.
    }
  }

  return (
    <section aria-labelledby='orders-heading' className='flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div className='flex flex-col gap-2'>
          <h2 id='orders-heading' className='account-section-title'>My orders</h2>
          <p className='text-sm'>Orders placed with this account appear here, newest first.</p>
        </div>
        {!error && (
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={isValidating}
            onClick={refreshOrders}
          >
            Refresh orders
          </Button>
        )}
      </div>
      {isLoading && !error && !orderResults && <ProfileOrdersLoading />}
      {error && (
        <ApiFeedback
          error
          message={error.message}
          onRetry={refreshOrders}
          isRetrying={isValidating}
        />
      )}
      {error && !orderResults && !accessDenied && page > 1 && (
        <Button type='button' variant='outline' className='self-start' onClick={() => setPage(page - 1)}>
          Previous
        </Button>
      )}
      {error && orderResults && (
        <p role='status' className='text-sm'>Showing previous results. Order statuses may have changed.</p>
      )}
      {orderResults && orderResults.items.length > 0 && (
        <div className='flex flex-col gap-3'>
          {orderResults.items.map((order) => {
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0)

            return (
              <article
                key={order.id}
                aria-labelledby={'order-' + order.id}
                className='flex min-w-0 flex-col gap-4 border border-gray-200 bg-background p-4 sm:p-5'
              >
                <div className='flex flex-wrap items-start justify-between gap-3'>
                  <div className='flex min-w-0 flex-col gap-1'>
                    <h3 id={'order-' + order.id} className='wrap-anywhere text-sm font-semibold'>
                      Order {order.id}
                    </h3>
                    <time dateTime={order.created_at} className='text-xs'>{formatOrderDate(order.created_at)}</time>
                  </div>
                  <p className='wrap-anywhere text-base font-semibold'>{formatServerMoney(order.total)}</p>
                </div>
                <div className='flex flex-col gap-2'>
                  <p className='wrap-anywhere text-sm'>
                    {order.items.slice(0, 2).map((item) => item.name).join(', ')}
                    {order.items.length > 2 && ' and more'}
                  </p>
                  <p className='text-xs'>{itemCount} {itemCount === 1 ? 'item' : 'items'}</p>
                </div>
                <ProfileOrderStatus order={order} />
                <div className='flex flex-wrap items-center justify-between gap-4 border-t border-gray-200 pt-4'>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    aria-label={'View details for order ' + order.id}
                    onClick={() => setSelectedOrderId(order.id)}
                  >
                    View details
                  </Button>
                  <ProfileOrderLink order={order} />
                </div>
              </article>
            )
          })}
        </div>
      )}
      {!error && page === 1 && orderResults?.total === 0 && (
        <div className='flex flex-col items-start gap-4 border border-gray-200 bg-background p-6 sm:p-8'>
          <Package aria-hidden='true' strokeWidth={1.5} className='size-6 text-primary' />
          <div className='flex flex-col gap-1'>
            <h3 className='text-base font-semibold'>You haven’t placed an order yet</h3>
            <p className='max-w-md text-sm'>Your purchases, payment status, and delivery progress will appear here.</p>
          </div>
          <Button asChild>
            <Link href='/shop'>Explore the shop</Link>
          </Button>
        </div>
      )}
      {orderResults && (pageCount > 1 || page > 1) && (
        <nav aria-label='Order history pages' className='flex flex-wrap items-center justify-between gap-3'>
          <Button
            type='button'
            variant='outline'
            disabled={page <= 1 || isLoading}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <p role='status' className='text-sm'>
            {page <= pageCount ? 'Page ' + page + ' of ' + pageCount : 'Page unavailable'}
          </p>
          <Button
            type='button'
            variant='outline'
            disabled={page >= pageCount || isLoading}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
      {!error && page > 1 && orderResults?.items.length === 0 && (
        <p className='text-sm'>No orders on this page. Choose Previous to see earlier results.</p>
      )}
      <ProfileOrderDetailsSheet
        orderId={selectedOrder?.id ?? null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedOrderId(null)
          }
        }}
      />
    </section>
  )
}
