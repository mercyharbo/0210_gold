import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { kobo } from '@/lib/admin/sale-draft'
import { actionNames, ownedQuantity, type ActionFields, type SaleAction } from '@/lib/admin/sale-detail'
import { receiptSchema, type SaleReceipt } from '@/lib/validations/admin-sales'
import { useToast } from '@/stores/hooks/use-toast'
import type { BalancePayment, CloseSale, RecordedSale } from '@/types/admin-sales'
import { CloseFields, PaymentFields } from './action-fields'
import { ActionReview, type Review } from './action-review'

type Props = {
  sale: SaleReceipt
  disabled: boolean
  onSaved: (restocked: boolean) => Promise<void>
  refresh: () => void
}

const defaults: ActionFields = { amount: '', receipt: '', reason: '', restock: '' }

export function SaleActions({ sale, disabled, onSaved, refresh }: Props) {
  const form = useForm<ActionFields>({ defaultValues: defaults })
  const request = useApiRequest<RecordedSale, BalancePayment | CloseSale>()
  const { toast } = useToast()
  const [action, setAction] = useState<SaleAction | null>(null)
  const [review, setReview] = useState<Review | null>(null)
  const [uncertain, setUncertain] = useState(false)

  const deposit = sale.status === 'deposit'
  const owned = ownedQuantity(sale)
  const stale = action && ((action === 'returned' ? 'completed' : 'deposit') !== sale.status ||
    (review && review.collected !== sale.collected))
  const canRetry = uncertain && review
  const closed = sale.status === 'returned' || sale.status === 'cancelled'

  function dismiss() {
    if (request.loading) return
    setAction(null)
    if (!uncertain) {
      setReview(null)
      form.reset(defaults)
    }
  }

  function prepare(values: ActionFields) {
    if (!action || disabled || stale) return
    setReview({
      action, key: crypto.randomUUID(), owned, collected: sale.collected, due: sale.balance_due,
      values: { ...values, reason: values.reason.trim(), receipt: values.receipt.trim() },
    })
  }

  async function confirm() {
    if (!review || request.loading || (!uncertain && (disabled || stale))) return
    const { values, key, collected } = review
    const endpoint = `/api/admin/inventory/sales/${sale.id}`
    const options = { headers: { 'Idempotency-Key': key } }
    const restock = review.action !== 'payment' && review.owned > 0 && values.restock === 'yes'

    try {
      const result = review.action === 'payment'
        ? await request.execute('post', `${endpoint}/collections`, {
            amount: values.amount, receipt: values.receipt, expected_collected: collected,
          }, options)
        : await request.execute('post', `${endpoint}/close`, {
            action: review.action, restock, reason: values.reason, expected_collected: collected,
          }, options)

      const saved = receiptSchema.parse(result.data)
      const applied = review.action === 'payment'
        ? kobo(saved.collected) >= kobo(collected) + kobo(values.amount)
        : saved.status === review.action
      if (saved.id !== sale.id || !applied) throw new Error('Unexpected sale update')
      toast(result.message || 'Sale updated.', 'success')
    } catch (error) {
      const api = error instanceof ApiError ? error : null
      toast(api?.message || 'Unable to confirm this update.', 'failure')
      if (!api || api.status < 400 || api.status >= 500 || api.status === 408 ||
        (uncertain && ![404, 409, 422].includes(api.status))) {
        setUncertain(true)
        return
      }

      setUncertain(false)
      setReview(null)
      if (api.status === 409 || api.status === 404) refresh()
      let first = true
      for (const [path, messages] of Object.entries(api.fieldErrors ?? {})) {
        const field = path.split('.').at(-1)
        if (field !== 'amount' && field !== 'receipt' && field !== 'restock' && field !== 'reason') continue
        form.setError(field, { message: messages[0] })
        if (first) requestAnimationFrame(() => form.setFocus(field))
        first = false
      }
      return
    }

    setAction(null)
    setReview(null)
    setUncertain(false)
    form.reset(defaults)
    await onSaved(restock)
  }

  if (closed && !action && !canRetry) return null

  return (
    <section className='grid min-w-0 gap-3 rounded-xl border p-5'>
      <h2 className='font-medium'>Sale actions</h2>
      {canRetry ? (
        <Button onClick={() => setAction(review.action)}>Review pending update</Button>
      ) : (
        <>
          {deposit && (
            <Button disabled={disabled} onClick={() => setAction('payment')}>Record payment</Button>
          )}
          <Button variant='outline' disabled={disabled} onClick={() => setAction(deposit ? 'cancelled' : 'returned')}>
            {deposit ? 'Cancel sale' : 'Record return'}
          </Button>
        </>
      )}
      <Dialog open={!!action} onOpenChange={open => { if (!open) dismiss() }}>
        <DialogContent className='max-h-[90dvh] overflow-y-auto' showCloseButton={!request.loading}>
          <DialogHeader>
            <DialogTitle>{action && actionNames[action]}</DialogTitle>
            <DialogDescription className='wrap-anywhere'>
              {sale.reference} · {action === 'payment'
                ? 'Only record money already received outside the website.'
                : 'This action applies to every product and does not issue a refund.'}
            </DialogDescription>
          </DialogHeader>
          {uncertain && (
            <p role='alert' className='text-sm text-destructive'>
              The result is unknown. Retry the same update to check it safely.
            </p>
          )}
          {!uncertain && stale && (
            <p role='alert' className='text-sm text-destructive'>
              This sale changed. Check the latest balance before continuing.
            </p>
          )}
          {review ? (
            <>
              <ActionReview review={review} />
              <DialogFooter>
                {!uncertain && (
                  <Button variant='outline' disabled={request.loading} onClick={() => setReview(null)}>Edit</Button>
                )}
                <Button disabled={request.loading || (!uncertain && (disabled || !!stale))} onClick={confirm}>
                  {request.loading ? 'Saving…' : uncertain ? 'Retry same update' : 'Confirm ' + (
                    review.action === 'payment' ? 'payment' : review.action === 'cancelled' ? 'cancellation' : 'return'
                  )}
                </Button>
              </DialogFooter>
            </>
          ) : action && (
            <FormProvider {...form}>
              <form noValidate autoComplete='off' className='grid min-w-0 gap-5' onSubmit={form.handleSubmit(prepare)}>
                {action === 'payment' ? <PaymentFields due={sale.balance_due} /> : <CloseFields owned={owned} />}
                <DialogFooter>
                  <Button type='button' variant='outline' onClick={dismiss}>Go back</Button>
                  <Button type='submit' disabled={disabled || !!stale}>Review</Button>
                </DialogFooter>
              </form>
            </FormProvider>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
