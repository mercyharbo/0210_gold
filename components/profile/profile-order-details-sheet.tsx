'use client'

import { RefreshCw } from 'lucide-react'

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { matchesPayment } from '@/lib/commerce/payment-status'
import { ProfileOrderDetails } from './profile-order-details'
import { ProfileOrderDetailsLoading } from './profile-orders-loading'

export function ProfileOrderDetailsSheet({ orderId, onOpenChange }: {
  orderId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const { data, error, isLoading, isValidating, mutate } = useCheckoutOrder(orderId, 'signed_in')
  const accessDenied = error && [401, 403, 404].includes(error.status)
  const matches = matchesPayment(data?.data, orderId, 'signed_in')
  const order = orderId && !accessDenied && matches ? data?.data : undefined

  async function refreshOrder() {
    try {
      await mutate()
    } catch {
      // The read hook exposes failures to ApiFeedback.
    }
  }

  return (
    <Sheet open={Boolean(orderId)} onOpenChange={onOpenChange}>
      <SheetContent
        side='right'
        className='overflow-y-auto rounded-none bg-background p-6 text-foreground data-[side=right]:w-9/10 data-[side=right]:sm:w-full data-[side=right]:sm:max-w-lg'
      >
        <div className='flex min-w-0 flex-col gap-6'>
          <SheetHeader className='gap-2 p-0 text-left'>
            <SheetTitle className='wrap-anywhere text-xl font-semibold'>
              {orderId ? `Order ${orderId}` : 'Order details'}
            </SheetTitle>
            <SheetDescription>Your saved purchase and delivery details.</SheetDescription>
          </SheetHeader>
          {isLoading && !error && !order && <ProfileOrderDetailsLoading />}
          {orderId && (error || (!isLoading && !order)) && (
            <ApiFeedback
              error
              message={error?.message || 'We couldn’t verify this order. Refresh to try again.'}
              onRetry={refreshOrder}
              isRetrying={isValidating}
            />
          )}
          {order && (
            <>
              {error ? (
                <p role='status' className='text-sm'>Showing the last available order details. The status may have changed.</p>
              ) : (
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='self-start gap-2 rounded-none'
                  disabled={isValidating}
                  aria-busy={isValidating}
                  onClick={refreshOrder}
                >
                  <RefreshCw
                    aria-hidden='true'
                    className='size-4'
                  />
                  Refresh order
                </Button>
              )}
              <ProfileOrderDetails order={order} />
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
