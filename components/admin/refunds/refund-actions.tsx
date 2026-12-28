'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { formatServerMoney } from '@/lib/commerce/money'
import { matchesOrder, recoverySchema, refundAction, refundSchema, type Refund, type RefundBody } from '@/lib/validations/admin-refund'
import { useToast } from '@/stores/hooks/use-toast'
import type { AdminOrder } from '@/types/admin-orders'

type Props = {
  order: AdminOrder
  refund: Refund
  disabled: boolean
  refresh: (saved?: Refund) => Promise<void>
}

export function RefundActions({ order, refund, disabled, refresh }: Props) {
  const { execute, loading } = useApiRequest<Refund, RefundBody>()
  const { toast } = useToast()
  const [confirming, setConfirming] = useState(false)
  const [checking, setChecking] = useState(false)
  const form = useForm<{ provider_id: string }>({
    resolver: zodResolver(recoverySchema),
    defaultValues: { provider_id: '' },
  })

  const action = refundAction(order, refund)
  const submitting = action === 'submit' || action === 'retry'
  const label = action === 'retry' ? 'Retry full refund' : 'Request full refund'
  const busy = loading || checking || disabled
  const fieldError = form.formState.errors.provider_id

  async function checkRecords() {
    setChecking(true)
    try {
      await refresh()
    } catch {
      toast('Refresh the case and check its current status before continuing.', 'warning')
    } finally {
      setChecking(false)
    }
  }

  async function send(providerId?: string) {
    if (!action || busy || (submitting && !confirming) || (action === 'recover' && !providerId)) return
    const endpoint = `/api/admin/refunds/${order.id}`
    let result
    try {
      result = submitting
        ? await execute('post', endpoint, action === 'retry' ? { retry_of: refund.attempt_id } : {})
        : await execute('post', `${endpoint}/reconcile`, providerId ? { provider_id: providerId } : {})
    } catch (error) {
      setConfirming(false)
      toast(error instanceof Error ? error.message : 'Unable to check the refund.', 'failure')
      if (error instanceof ApiError) {
        const message = error.fieldErrors?.provider_id?.[0] || error.fieldErrors?.['body.provider_id']?.[0]
        if (message) form.setError('provider_id', { type: 'server', message }, { shouldFocus: true })
        if (error.status === 422) return
      }
      await checkRecords()
      return
    }

    setConfirming(false)
    const parsed = refundSchema.safeParse(result.data)
    const expectedProvider = refund.provider_id || providerId
    const wrongAttempt = !submitting && parsed.success && (
      parsed.data.attempt_id !== refund.attempt_id || parsed.data.provider_id !== expectedProvider
    )
    if (!parsed.success || wrongAttempt || !matchesOrder(order, parsed.data)) {
      toast('The refund response could not be verified. Checking the saved case.', 'warning')
      await checkRecords()
      return
    }

    const saved = parsed.data
    const attention = ['manual', 'failed', 'review', 'submitting'].includes(saved.status)
    toast(result.message || 'Refund status updated.', attention ? 'warning' : 'success')
    setChecking(true)
    try {
      await refresh(saved)
    } catch {
      toast('Refund response received. Refresh to see the latest order information.', 'warning')
    } finally {
      setChecking(false)
    }
  }

  if (!action) return null
  if (submitting) {
    return (
      <>
        <Button className='h-10 self-start' disabled={busy} onClick={() => setConfirming(true)}>
          {label}
        </Button>
        <ConfirmDialog
          isOpen={confirming && !disabled}
          onOpenChange={setConfirming}
          title={label + '?'}
          description={`Order ${order.id} · ${formatServerMoney(refund.amount)} including delivery. Bachs will check eligibility and can submit the full sandbox refund. Bank transfers go to manual follow-up.`}
          confirmText={label}
          isPending={busy}
          onConfirm={() => void send()}
        />
      </>
    )
  }

  if (action === 'verify') {
    return (
      <Button className='h-10 self-start' disabled={busy} onClick={() => void send()}>
        {loading ? 'Checking…' : 'Check with Bachs'}
      </Button>
    )
  }

  return (
    <form className='flex min-w-0 flex-col gap-4' onSubmit={form.handleSubmit(values => send(values.provider_id))}>
      <p className='text-sm'>Find the refund ID for this attempt in Bachs. Verification only checks the existing refund.</p>
      <Field>
        <FieldLabel htmlFor='refund-id'>Bachs refund ID</FieldLabel>
        <Input
          {...form.register('provider_id')}
          id='refund-id'
          autoComplete='off'
          placeholder='rfnd_…'
          className='h-10'
          readOnly={busy}
          maxLength={200}
          aria-required='true'
          aria-invalid={Boolean(fieldError)}
          aria-describedby={fieldError && 'refund-id-error'}
        />
        {fieldError && <FieldError id='refund-id-error'>{fieldError.message}</FieldError>}
      </Field>
      <Button type='submit' className='h-10 self-start' disabled={busy}>
        {loading ? 'Checking…' : 'Verify refund ID'}
      </Button>
    </form>
  )
}
