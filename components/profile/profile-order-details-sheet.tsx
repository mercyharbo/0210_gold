'use client'

import { RefreshCw } from 'lucide-react'

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useCheckoutOrder } from '@/hooks/use-commerce-endpoint'
import { ProfileOrderDetails } from './profile-order-details'
import { ProfileOrderDetailsLoading } from './profile-orders-loading'

export function ProfileOrderDetailsSheet({ orderId, onOpenChange }: {
  orderId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const { data, error, isLoading, isValidating, mutate } = useCheckoutOrder(orderId, 'signed_in')
  const accessDenied = error && [401, 403, 404].includes(error.status)
  const order = accessDenied ? undefined : data?.data

  return (
    <Sheet open={Boolean(orderId)} onOpenChange={onOpenChange}>
      <SheetContent
        side='right'
        className='w-full overflow-y-auto rounded-none bg-background p-6 text-foreground sm:max-w-lg'
      >
        <div className='flex min-w-0 flex-col gap-6'>
          <SheetHeader className='gap-2 p-0 text-left'>
            <SheetTitle className='wrap-anywhere text-xl font-semibold'>
              {orderId ? `Order ${orderId}` : 'Order details'}
            </SheetTitle>
            <SheetDescription>Your saved purchase and delivery details.</SheetDescription>
          </SheetHeader>
          {isLoading && !order && <ProfileOrderDetailsLoading />}
          {error && (
            <ApiFeedback
              error
              message={error.message}
              onRetry={() => void mutate()}
              isRetrying={isValidating}
            />
          )}
          {order && (
            <>
              <Button
                type='button'
                variant='outline'
                size='sm'
                className='self-start gap-2 rounded-none'
                disabled={isValidating}
                aria-busy={isValidating}
                onClick={() => void mutate()}
              >
                <RefreshCw
                  aria-hidden='true'
                  className={`size-4 ${isValidating ? 'animate-spin motion-reduce:animate-none' : ''}`}
                />
                {isValidating ? 'Refreshing...' : 'Refresh order'}
              </Button>
              <ProfileOrderDetails order={order} />
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
