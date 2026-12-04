'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { adminOrderKey, nextOrderStep, relatedAdminOrderRead } from '@/lib/commerce/admin-order-detail'
import { adminDispatchSchema, type AdminDispatchValues } from '@/lib/validations/admin-dispatch'
import { useStoreAdminOrderDetail } from '@/stores/hooks/use-admin-order-detail'
import { useToast } from '@/stores/hooks/use-toast'
import type { AdminOrder } from '@/types/admin-orders'
import { adminOrderSchema } from '@/lib/validations/admin-orders'

export function OrderDispatchDialog({ order }: { order: AdminOrder }) {
  const { dialog, closeDialog } = useStoreAdminOrderDetail()
  const { execute, loading } = useApiRequest<AdminOrder>()
  const { mutate, cache } = useSWRConfig()
  const { toast } = useToast()
  const form = useForm<AdminDispatchValues>({ resolver: zodResolver(adminDispatchSchema), defaultValues: { carrier: '', tracking_reference: '' } })
  const busy = loading || form.formState.isSubmitting
  const open = dialog?.orderId === order.id && dialog.action === 'shipped' && nextOrderStep(order)?.status === 'shipped'

  async function submit(values: AdminDispatchValues) {
    if (loading || nextOrderStep(order)?.status !== 'shipped') return
    let result
    try {
      result = await execute('post', `/admin/orders/${encodeURIComponent(order.id)}/fulfilment-transitions`, {
        status: 'shipped', carrier: values.carrier, tracking_reference: values.tracking_reference,
      })
    } catch (error) {
      if (error instanceof ApiError) {
        let focused = false
        for (const name of ['carrier', 'tracking_reference'] as const) {
          const message = error.fieldErrors?.[name]?.[0] || error.fieldErrors?.[`body.${name}`]?.[0]
          if (message) {
            form.setError(name, { type: 'server', message }, { shouldFocus: !focused })
            focused = true
          }
        }
        if (error.status === 409) void mutate(adminOrderKey(order.id)).catch(() => undefined)
      }
      toast(error instanceof Error ? error.message : 'Unable to save the delivery details.', 'failure')
      return
    }
    form.reset()
    closeDialog()
    toast(result.message || 'Delivery details saved.', 'success')
    try {
      await mutate(adminOrderKey(order.id), { ...result, data: adminOrderSchema.parse(result.data) }, false)
      await mutate(relatedAdminOrderRead)
      for (const key of cache.keys()) {
        if (relatedAdminOrderRead(key) && cache.get(key)?.error) throw new Error('Refresh failed')
      }
    } catch {
      toast('Delivery details were saved, but refreshing failed. Refresh the order views.', 'warning')
      void mutate(adminOrderKey(order.id)).catch(() => undefined)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value && !busy) closeDialog() }}>
      <DialogContent
        showCloseButton={!busy}
        onEscapeKeyDown={(event) => { if (busy) event.preventDefault() }}
        onInteractOutside={(event) => { if (busy) event.preventDefault() }}
        className='rounded-lg'
      >
        <DialogHeader>
          <DialogTitle>Mark as dispatched</DialogTitle>
          <DialogDescription>Enter the carrier and tracking reference for this paid order.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(submit)} className='flex flex-col gap-6'>
          <FieldGroup>
            {(['carrier', 'tracking_reference'] as const).map((name) => (
              <Field key={name} data-invalid={Boolean(form.formState.errors[name])}>
                <FieldLabel htmlFor={`dispatch-${name}`}>{name === 'carrier' ? 'Carrier' : 'Tracking reference'}</FieldLabel>
                <Input
                  id={`dispatch-${name}`} {...form.register(name)} disabled={busy}
                  maxLength={name === 'carrier' ? 100 : 200}
                  aria-invalid={Boolean(form.formState.errors[name])}
                  aria-describedby={form.formState.errors[name] ? `dispatch-${name}-error` : undefined}
                  className='h-10 rounded-md'
                />
                {form.formState.errors[name] && <FieldError id={`dispatch-${name}-error`}>{form.formState.errors[name]?.message}</FieldError>}
              </Field>
            ))}
          </FieldGroup>
          <DialogFooter>
            <Button type='button' variant='outline' disabled={busy} onClick={closeDialog} className='rounded-md'>Cancel</Button>
            <Button type='submit' disabled={busy} className='rounded-md'>{busy ? 'Saving…' : 'Mark as dispatched'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
