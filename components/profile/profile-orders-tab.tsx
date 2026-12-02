'use client'

import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { Package } from 'lucide-react'
import Link from '@/components/storefront/navigation-link'
import { useState } from 'react'
import {
  formatOrderDate,
  formatOrderNgn,
  ProfileOrderDetailsSheet,
  type AccountOrder,
} from './profile-order-details-sheet'

interface ProfileOrdersTabProps {
  orders?: AccountOrder[]
}

export function ProfileOrdersTab({ orders = [] }: ProfileOrdersTabProps) {
  const [selectedOrder, setSelectedOrder] = useState<AccountOrder | null>(null)

  return (
    <section aria-labelledby='orders-heading' className='flex flex-col gap-6'>
      <div className='flex flex-col gap-2'>
        <h2 id='orders-heading' className='account-section-title'>
          My orders
        </h2>
        <p className='text-sm text-gray-600'>
          Track your purchases, payment status, and delivery progress.
        </p>
      </div>

      {orders.length > 0 ? (
        <div className='flex flex-col gap-3'>
          {orders.map((order) => {
            const itemCount = order.items.reduce(
              (sum, item) => sum + item.quantity,
              0,
            )

            return (
              <article
                key={order.id}
                className='flex flex-col gap-4 border border-gray-200 bg-background p-4 md:grid md:grid-cols-[minmax(0,1.4fr)_auto_auto_auto] md:items-center md:gap-6'
              >
                <div className='flex flex-col gap-1'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <h3 className='text-sm font-semibold text-foreground'>
                      Order {order.id}
                    </h3>
                    <span className='text-xs text-gray-600'>
                      {formatOrderDate(order.created_at)}
                    </span>
                  </div>
                  <p className='text-xs text-gray-600'>
                    {itemCount} {itemCount === 1 ? 'item' : 'items'}
                  </p>
                </div>

                <div className='flex flex-wrap items-center gap-2'>
                  <StatusBadge status={order.status.replaceAll('_', ' ')} />
                  <StatusBadge
                    status={order.fulfilment_status.replaceAll('_', ' ')}
                  />
                </div>

                <p className='text-sm font-semibold text-foreground'>
                  {formatOrderNgn(order.total)}
                </p>

                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={() => setSelectedOrder(order)}
                >
                  View details
                </Button>
              </article>
            )
          })}
        </div>
      ) : (
        <div className='flex flex-col items-start gap-4 border border-gray-200 bg-background p-6 sm:p-8'>
          <Package
            aria-hidden='true'
            strokeWidth={1.5}
            className='size-6 text-primary'
          />
          <div className='flex flex-col gap-1'>
            <h3 className='text-base font-semibold text-foreground'>
              You haven’t placed an order yet
            </h3>
            <p className='max-w-md text-sm text-gray-600'>
              When you place an order, your items, payment status, and delivery
              progress will appear here.
            </p>
          </div>
          <Button asChild>
            <Link href='/shop'>Explore the shop</Link>
          </Button>
        </div>
      )}

      <ProfileOrderDetailsSheet
        order={selectedOrder}
        onOpenChange={(open) => {
          if (!open) setSelectedOrder(null)
        }}
      />
    </section>
  )
}
