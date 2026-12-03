'use client'

import { useRef, useState } from 'react'
import { useSWRConfig } from 'swr'

import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useApiRequest } from '@/hooks/use-api-request'
import { checkoutOrderKey } from '@/hooks/use-commerce-endpoint'
import { canCancelCheckout } from '@/lib/commerce/payment-status'
import { clearCheckoutRecovery } from '@/lib/commerce/recovery'
import { useToast } from '@/stores/hooks/use-toast'
import type { CheckoutOrder } from '@/types/commerce'

export function CheckoutRecoveryPanel({
  order,
  onCancelled,
}: {
  order: CheckoutOrder
  onCancelled: (message: string) => void
}) {
  const [open, setOpen] = useState(false)
  const pending = useRef(false)
  const { execute, loading, error } = useApiRequest<CheckoutOrder>()
  const { mutate } = useSWRConfig()
  const { toast } = useToast()

  async function handleCancelUnstartedOrder() {
    if (pending.current || !canCancelCheckout(order)) return
    pending.current = true
    try {
      const response = await execute(
        'post',
        `/orders/${encodeURIComponent(order.id)}/cancel?checkout_type=${order.checkout_type}`,
      )
      const message = response.message || 'Your unfinished order was cancelled.'
      setOpen(false)
      clearCheckoutRecovery(order.id)
      toast(message, 'success')
      onCancelled(message)
      try {
        await mutate(checkoutOrderKey(order.id, order.checkout_type), response, false)
      } catch {
        toast(
          'Your order was cancelled, but these details could not refresh. Please refresh the page.',
          'warning',
        )
      }
    } catch {
      // Keep confirmation and inputs intact; the service checks the current payment state.
    } finally {
      pending.current = false
    }
  }

  if (!canCancelCheckout(order)) return null

  return (
    <section
      aria-label='Unfinished checkout'
      className='flex flex-col items-start gap-3 border-t border-border pt-4'
    >
      <p className='text-sm'>
        Payment has not started for this order. You can cancel it to use your current checkout details.
      </p>
      <Button type='button' variant='outline' disabled={loading} onClick={() => setOpen(true)}>
        Cancel unfinished order
      </Button>
      <ApiFeedback error message={error?.message} />
      <ConfirmDialog
        isOpen={open}
        onOpenChange={setOpen}
        title='Cancel this unfinished order?'
        description='We will check that payment has not started before cancelling. Your bag and delivery details will stay available.'
        confirmText='Cancel order'
        cancelText='Keep order'
        isPending={loading}
        onConfirm={() => {
          void handleCancelUnstartedOrder()
        }}
      />
    </section>
  )
}
