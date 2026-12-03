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
import { ProfileOrderStatus } from './profile-order-status'
import { ProfileOrdersLoading } from './profile-orders-loading'

export function ProfileOrdersTab() {
  const [page, setPage] = useState(1)
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const { data, error, isLoading, isValidating, mutate } = useAccountOrders(page)

  const accessDenied = error && [401, 403].includes(error.status)
  const orderResults = accessDenied ? undefined : data?.data

  return (
    <section aria-labelledby='orders-heading' className='flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div className='flex flex-col gap-2'>
          <h2 id='orders-heading' className='account-section-title'>My orders</h2>
          <p className='text-sm'>Track your purchases, payment status, and delivery progress.</p>
        </div>
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={isValidating}
          onClick={() => void mutate()}
        >
          {isValidating ? 'Refreshing...' : 'Refresh orders'}
        </Button>
      </div>
      {isLoading && !orderResults && <ProfileOrdersLoading />}
      {error && (
        <ApiFeedback
          error
          message={error.message}
          onRetry={() => void mutate()}
          isRetrying={isValidating}
        />
      )}
      {orderResults && orderResults.items.length > 0 && (
        <div className='flex flex-col gap-3'>
          {orderResults.items.map((order) => {
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0)

            return (
              <article
                key={order.id}
                className='flex min-w-0 flex-col gap-4 border border-gray-200 bg-background p-4 md:grid md:grid-cols-[minmax(0,1.4fr)_auto_auto_auto] md:items-center md:gap-6'
              >
                <div className='flex min-w-0 flex-col gap-1'>
                  <h3 className='wrap-anywhere text-sm font-semibold'>Order {order.id}</h3>
                  <time dateTime={order.created_at} className='text-xs'>{formatOrderDate(order.created_at)}</time>
                  <p className='text-xs'>{itemCount} {itemCount === 1 ? 'item' : 'items'}</p>
                </div>
                <ProfileOrderStatus order={order} />
                <p className='wrap-anywhere text-sm font-semibold'>{formatServerMoney(order.total)}</p>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={() => setSelectedOrderId(order.id)}
                >
                  View details
                </Button>
              </article>
            )
          })}
        </div>
      )}
      {!error && orderResults?.total === 0 && (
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
      {orderResults && orderResults.total > 0 && (
        <nav aria-label='Order history pages' className='flex flex-wrap items-center justify-between gap-3'>
          <Button
            type='button'
            variant='outline'
            disabled={page <= 1 || isLoading}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <p role='status' className='text-sm'>Page {orderResults.page}</p>
          <Button
            type='button'
            variant='outline'
            disabled={orderResults.page * orderResults.page_size >= orderResults.total || isLoading}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
      {!error && orderResults && orderResults.total > 0 && orderResults.items.length === 0 && (
        <p className='text-sm'>No orders on this page. Choose Previous to see earlier results.</p>
      )}
      <ProfileOrderDetailsSheet
        orderId={selectedOrderId}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedOrderId(null)
          }
        }}
      />
    </section>
  )
}
