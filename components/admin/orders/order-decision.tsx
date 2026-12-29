'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { adminOrderKey, canDecide, customerOrderRelatedRead } from '@/lib/commerce/admin-order-detail'
import { formatServerMoney } from '@/lib/commerce/money'
import { refreshAdminOrder } from '@/lib/commerce/refresh-admin-order'
import { decisionNoteSchema } from '@/lib/validations/admin-orders'
import { useStoreAdminOrderDetail } from '@/stores/hooks/use-admin-order-detail'
import { useToast } from '@/stores/hooks/use-toast'
import type { AdminOrder } from '@/types/admin-orders'
import type { components } from '@/types/api-schema'

type DecisionBody = components['schemas']['AcceptanceBody']

export function OrderDecision({ order }: { order: AdminOrder }) {
  const { dialog, openDialog } = useStoreAdminOrderDetail()
  const action = dialog?.orderId === order.id ? dialog.action : null

  return (
    <div className='flex flex-wrap gap-3 print:hidden'>
      <Button className='h-10' onClick={() => openDialog(order.id, 'accepted')}>
        Accept order
      </Button>
      <Button className='h-10' variant='outline' onClick={() => openDialog(order.id, 'declined')}>
        Decline order
      </Button>
      {(action === 'accepted' || action === 'declined') && (
        <OrderDecisionDialog key={action} order={order} decision={action} />
      )}
    </div>
  )
}

export function OrderDecisionDialog({ order, decision }: { order: AdminOrder; decision: DecisionBody['decision'] }) {
  const { closeDialog } = useStoreAdminOrderDetail()
  const { execute, loading } = useApiRequest<AdminOrder, DecisionBody>()
  const swr = useSWRConfig()
  const { toast } = useToast()
  const form = useForm<Pick<DecisionBody, 'note'>>({
    resolver: zodResolver(decisionNoteSchema),
    defaultValues: { note: '' },
  })

  const busy = loading || form.formState.isSubmitting
  const accepting = decision === 'accepted'
  const label = accepting ? 'Accept order' : 'Decline order'
  const error = form.formState.errors.note

  async function submit({ note }: Pick<DecisionBody, 'note'>) {
    if (loading || !canDecide(order)) return
    let result
    try {
      result = await execute('post', `/admin/orders/${encodeURIComponent(order.id)}/acceptance`, { decision, note })
    } catch (cause) {
      if (cause instanceof ApiError) {
        const message = cause.fieldErrors?.note?.[0] || cause.fieldErrors?.['body.note']?.[0]
        if (message) form.setError('note', { type: 'server', message }, { shouldFocus: true })
        if (cause.status === 409) void swr.mutate(adminOrderKey(order.id)).catch(() => undefined)
      }
      toast(cause instanceof Error ? cause.message : 'Unable to record this decision.', 'failure')
      return
    }

    closeDialog()
    toast(result.message || 'Order decision recorded.', 'success')
    try {
      await refreshAdminOrder(
        swr,
        order.id,
        result.data?.acceptance_status === decision ? result : { ...result, data: undefined },
        customerOrderRelatedRead,
      )
    } catch {
      toast('Decision saved. Refresh to see the latest order information.', 'warning')
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) closeDialog() }}>
      <DialogContent showCloseButton={!busy} className='rounded-lg'>
        <DialogHeader>
          <DialogTitle>{label}?</DialogTitle>
          <DialogDescription>
            {accepting
              ? 'Confirm that every item is available at the saved price. This final decision allows preparation to start.'
              : 'This final decision stops delivery for the entire order and opens a refund request. It does not return funds.'}
          </DialogDescription>
        </DialogHeader>
        <p className='text-sm wrap-anywhere'>Order {order.id} · {formatServerMoney(order.total)}</p>
        <form onSubmit={form.handleSubmit(submit)} className='flex flex-col gap-6'>
          <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor='decision-note'>
              {accepting ? 'Availability confirmation' : 'Reason for declining'} (staff only)
            </FieldLabel>
            <Textarea
              {...form.register('note')}
              id='decision-note'
              maxLength={1000}
              readOnly={busy}
              aria-required='true'
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'decision-error' : undefined}
            />
            {error && <FieldError id='decision-error'>{error.message}</FieldError>}
          </Field>
          <DialogFooter>
            <Button type='button' variant='outline' disabled={busy} onClick={closeDialog}>Cancel</Button>
            <Button type='submit' variant={accepting ? 'default' : 'destructive'} disabled={busy}>
              {busy ? 'Saving…' : label}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
