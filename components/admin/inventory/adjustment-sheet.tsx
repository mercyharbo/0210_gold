import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useApiRequest } from '@/hooks/use-api-request'
import { optionLabel } from '@/lib/admin/inventory'
import {
  actions, adjustmentBody, affectedByAdjustment, matchesAdjustment, reasons, type AdjustmentFields,
} from '@/lib/admin/stock-adjustment'
import { ApiError } from '@/lib/api/client'
import { useStoreAdminInventory } from '@/stores/hooks/use-admin-inventory'
import { useToast } from '@/stores/hooks/use-toast'
import type { InventoryItem, StockAdjustment } from '@/types/admin-inventory'
import { AdjustmentInputs, StockPreview } from './adjustment-fields'

type Props = {
  activeKey: string
  product?: InventoryItem
  refresh: () => Promise<unknown>
}

type Review = {
  product: InventoryItem
  values: AdjustmentFields
  body: StockAdjustment
  key: string
}

export function AdjustmentSheet({ activeKey, product, refresh }: Props) {
  const { selectAdjustment } = useStoreAdminInventory()
  const { toast } = useToast()
  const { mutate } = useSWRConfig()
  const request = useApiRequest<unknown, StockAdjustment>()
  const form = useForm<AdjustmentFields>({
    defaultValues: {
      option: product?.options.length === 1 ? product.options[0].id : '',
      action: 'receipt', quantity: '', code: '', notes: '',
    },
  })
  const [review, setReview] = useState<Review | null>(null)
  const [uncertain, setUncertain] = useState(false)

  const owned = product?.availability_mode === 'owned_stock' ? product : undefined
  const shown = review?.product ?? owned
  const option = review?.product.options.find(row => row.id === review.values.option)
  const current = owned?.options.find(row => row.id === option?.id)
  const stale = review && !uncertain && (
    !owned || owned.physical !== review.product.physical || owned.reserved !== review.product.reserved ||
    option?.physical !== current?.physical || option?.reserved !== current?.reserved
  )

  function prepare(values: AdjustmentFields) {
    if (!owned || review) return
    const body = adjustmentBody(owned, values)
    if (!body) {
      form.setError('quantity', { message: 'Review the stock selection and quantity.' }, { shouldFocus: true })
      return
    }
    setReview({ product: owned, body, values: { ...values }, key: crypto.randomUUID() })
  }

  async function confirm() {
    if (!review || stale || request.loading) return
    try {
      const result = await request.execute('post', '/api/admin/inventory/adjustments', review.body, {
        headers: { 'Idempotency-Key': review.key },
      })
      if (!matchesAdjustment(result.data, review.body)) throw new Error('Unexpected movement')
      toast(result.message || 'Stock adjustment recorded.', 'success')
    } catch (error) {
      const api = error instanceof ApiError ? error : null
      toast(api?.message || 'Unable to confirm the adjustment.', 'failure')
      if (!api || api.status < 400 || api.status >= 500 || api.status === 408 ||
        (uncertain && ![404, 409, 422].includes(api.status))) {
        setUncertain(true)
        return
      }
      setUncertain(false)
      setReview(null)
      if (api.status === 409 || api.status === 404) void refresh().catch(() => undefined)
      const fields = new Map<string, keyof AdjustmentFields>([
        ['change', 'quantity'], ['reason', 'notes'], ['reason_code', 'code'],
        ['variant_id', 'option'], ['gold_option_id', 'option'],
      ])
      let first = true
      for (const [path, messages] of Object.entries(api.fieldErrors ?? {})) {
        const name = fields.get(path.split('.').at(-1) ?? '')
        if (!name) continue
        form.setError(name, { message: messages[0] })
        if (first) requestAnimationFrame(() => form.setFocus(name))
        first = false
      }
      return
    }

    selectAdjustment(null)
    try {
      const [response] = await Promise.all([
        refresh(),
        mutate(key => key !== activeKey && affectedByAdjustment(key),
          undefined, { revalidate: true }),
      ])
      if (!response) throw new Error('Missing refresh')
    } catch {
      toast('Stock was saved. Refresh Inventory to see the latest counts.', 'failure')
    }
  }

  function close() {
    if (!request.loading && !uncertain) selectAdjustment(null)
  }

  return (
    <Sheet open onOpenChange={open => { if (!open) close() }}>
      <SheetContent className='gap-0 data-[side=right]:w-full sm:max-w-md' showCloseButton={!request.loading && !uncertain}>
        <SheetHeader className='border-b pr-12'>
          <SheetTitle>{review ? 'Review adjustment' : 'Adjust stock'}</SheetTitle>
          <SheetDescription className='wrap-anywhere'>
            {shown ? [shown.name, shown.sku].filter(Boolean).join(' · ') : 'This product is no longer in the current results.'}
          </SheetDescription>
        </SheetHeader>
        <FormProvider {...form}>
          <form
            className='flex min-h-0 flex-1 flex-col'
            onSubmit={form.handleSubmit(prepare)}
            noValidate
          >
            <div className='flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5'>
              {review ? (
                <>
                  <div className='flex flex-col gap-2 wrap-anywhere' role='status'>
                    <p className='font-medium'>{actions[review.values.action]} · {review.values.quantity} {review.values.quantity === '1' ? 'piece' : 'pieces'}</p>
                    {option && <p>{[optionLabel(option), option.sku].filter(Boolean).join(' · ')}</p>}
                    <p>{reasons[review.body.reason_code]}</p>
                    {review.body.reason && <p>{review.body.reason}</p>}
                  </div>
                  <StockPreview product={review.product} values={review.values} />
                  {stale && <p role='alert'>Stock changed. Go back and review the latest counts.</p>}
                  {uncertain && (
                    <p role='alert'>The result is uncertain. Retry this same request before starting another adjustment.</p>
                  )}
                </>
              ) : owned && <AdjustmentInputs product={owned} />}
            </div>
            <SheetFooter className='border-t sm:flex-row'>
              <Button
                type='button'
                variant='outline'
                className='h-10 flex-1'
                disabled={request.loading}
                onClick={() => {
                  if (uncertain) selectAdjustment(null)
                  else if (review) setReview(null)
                  else close()
                }}
              >
                {uncertain ? 'Stop retrying' : review ? 'Back' : 'Cancel'}
              </Button>
              {review ? (
                <Button
                  key='confirm'
                  type='button'
                  className='h-10 flex-1'
                  disabled={request.loading || Boolean(stale)}
                  onClick={confirm}
                >
                  {request.loading ? 'Saving…' : uncertain ? 'Retry adjustment' : 'Confirm adjustment'}
                </Button>
              ) : owned && (
                <Button key='review' type='submit' className='h-10 flex-1'>Review adjustment</Button>
              )}
            </SheetFooter>
          </form>
        </FormProvider>
      </SheetContent>
    </Sheet>
  )
}
