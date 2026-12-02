'use client'

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { StatusBadge } from '@/components/ui/status-badge'
import type { components } from '@/types/api-schema'

export type AccountOrder = components['schemas']['OrderData']

const FULFILMENT_STAGES: AccountOrder['fulfilment_status'][] = [
  'unfulfilled',
  'processing',
  'shipped',
  'delivered',
]

export function formatOrderNgn(amount: string): string {
  const numeric = Number(amount)
  if (!Number.isFinite(numeric)) return amount

  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(numeric)
}

export function formatOrderDate(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return isoDate

  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
  }).format(parsed)
}

function formatStageLabel(stage: string): string {
  const formatted = stage.replaceAll('_', ' ')
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

export function ProfileOrderDetailsSheet({
  order,
  onOpenChange,
}: {
  order: AccountOrder | null
  onOpenChange: (open: boolean) => void
}) {
  const currentStageIndex = order
    ? FULFILMENT_STAGES.indexOf(order.fulfilment_status)
    : -1

  return (
    <Sheet open={Boolean(order)} onOpenChange={onOpenChange}>
      <SheetContent
        side='right'
        className='w-full overflow-y-auto rounded-none bg-background p-6 text-foreground sm:max-w-lg'
      >
        {order && (
          <div className='flex flex-col gap-6'>
            <SheetHeader className='gap-2 p-0 text-left'>
              <SheetTitle className='text-xl font-semibold text-foreground'>
                Order {order.id}
              </SheetTitle>
              <SheetDescription className='text-sm text-gray-600'>
                Placed on {formatOrderDate(order.created_at)}
              </SheetDescription>
            </SheetHeader>

            <div className='flex flex-wrap gap-3 border-y border-gray-200 py-4'>
              <div className='flex items-center gap-2'>
                <span className='text-xs text-gray-600'>Payment:</span>
                <StatusBadge status={order.status.replaceAll('_', ' ')} />
              </div>
              <div className='flex items-center gap-2'>
                <span className='text-xs text-gray-600'>Fulfilment:</span>
                <StatusBadge
                  status={order.fulfilment_status.replaceAll('_', ' ')}
                />
              </div>
            </div>

            <section aria-label='Fulfilment progress' className='flex flex-col gap-3'>
              <h3 className='text-sm font-semibold text-foreground'>
                Fulfilment progress
              </h3>
              <ol className='grid grid-cols-2 gap-2 sm:grid-cols-4'>
                {FULFILMENT_STAGES.map((stage, index) => {
                  const completed = index <= currentStageIndex
                  const current = index === currentStageIndex

                  return (
                    <li
                      key={stage}
                      className={`border px-3 py-2 text-xs ${
                        current
                          ? 'border-foreground bg-secondary font-medium text-primary-foreground'
                          : completed
                            ? 'border-gray-400 bg-gray-50 font-medium text-foreground'
                            : 'border-gray-200 bg-background text-gray-500'
                      }`}
                    >
                      {formatStageLabel(stage)}
                    </li>
                  )
                })}
              </ol>

              {(order.carrier || order.tracking_reference) && (
                <div className='flex flex-col gap-1 border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700'>
                  {order.carrier && <p>Carrier: {order.carrier}</p>}
                  {order.tracking_reference && (
                    <p>Tracking reference: {order.tracking_reference}</p>
                  )}
                </div>
              )}
            </section>

            <section aria-label='Order items' className='flex flex-col gap-3'>
              <h3 className='text-sm font-semibold text-foreground'>Items</h3>
              <ul className='divide-y divide-gray-200 border border-gray-200'>
                {order.items.map((item, index) => {
                  const options = [
                    item.size ? `Size: ${item.size}` : null,
                    item.color ? `Color: ${item.color}` : null,
                    item.karat ? `Karat: ${item.karat}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')

                  return (
                    <li
                      key={`${item.product_id}-${index}`}
                      className='flex items-start justify-between gap-4 p-3 text-sm'
                    >
                      <div className='flex flex-col gap-1'>
                        <p className='font-medium text-foreground'>{item.name}</p>
                        {options && (
                          <p className='text-xs text-gray-600'>{options}</p>
                        )}
                        <p className='text-xs text-gray-600'>
                          Qty {item.quantity} × {formatOrderNgn(item.unit_price)}
                        </p>
                      </div>
                      <p className='font-medium text-foreground'>
                        {formatOrderNgn(item.line_total)}
                      </p>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section aria-label='Shipping details' className='flex flex-col gap-2'>
              <h3 className='text-sm font-semibold text-foreground'>
                Shipping details
              </h3>
              <div className='flex flex-col gap-0.5 border border-gray-200 p-3 text-sm text-gray-700'>
                <p className='font-medium text-foreground'>{order.shipping.name}</p>
                <p>{order.shipping.address}</p>
                <p>
                  {order.shipping.local_area}, {order.shipping.state},{' '}
                  {order.shipping.country}
                </p>
                <p className='text-gray-600'>{order.shipping.phone}</p>
              </div>
            </section>

            <section aria-label='Order totals' className='flex flex-col gap-2 border-t border-gray-200 pt-4 text-sm'>
              <div className='flex justify-between text-gray-600'>
                <span>Subtotal</span>
                <span>{formatOrderNgn(order.subtotal)}</span>
              </div>
              <div className='flex justify-between text-gray-600'>
                <span>Delivery</span>
                <span>{formatOrderNgn(order.delivery)}</span>
              </div>
              <div className='flex justify-between border-t border-gray-200 pt-2 font-semibold text-foreground'>
                <span>Total</span>
                <span>{formatOrderNgn(order.total)}</span>
              </div>
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
