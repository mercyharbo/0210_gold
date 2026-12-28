'use client'

import { useState } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { useSWRConfig } from 'swr'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { Button } from '@/components/ui/button'
import { useApiRequest } from '@/hooks/use-api-request'
import { amounts, saleField, salePayload } from '@/lib/admin/sale-draft'
import { ApiError } from '@/lib/api/client'
import { affectedCatalogKey } from '@/lib/catalog/cache'
import { receiptSchema, reviewedLines, type SaleReceipt } from '@/lib/validations/admin-sales'
import { useToast } from '@/stores/hooks/use-toast'
import type { RecordedSale, SaleBatch, SaleForm } from '@/types/admin-sales'
import { SaleFields } from './sale-fields'
import { SaleLines } from './sale-lines'
import { SaleReview, type Review } from './sale-review'
import { SaleSummary, SavedSale } from './sale-summary'

function affected(key: unknown) {
  return affectedCatalogKey(key, 'products') || (typeof key === 'string' &&
    (key.startsWith('/api/admin/overview?') || key.startsWith('/api/admin/inventory/')))
}

export function RecordSale({ initialProductId }: { initialProductId?: string }) {
  const [saved, setSaved] = useState<SaleReceipt | null>(null)
  const [product, setProduct] = useState(initialProductId)

  return (
    <div className='@container flex min-w-0 flex-col gap-6'>
      <AdminPageHeader
        title={saved ? 'Sale receipt' : 'Record sale'}
        description={saved ? undefined : 'Record an offline, Instagram or WhatsApp payment. Agreed prices apply only to this sale.'}
      />
      {saved ? (
        <SavedSale sale={saved} again={() => setSaved(null)} />
      ) : (
        <SaleEditor
          initialProductId={product}
          onSaved={(receipt) => {
            setProduct(undefined)
            setSaved(receipt)
          }}
        />
      )}
    </div>
  )
}

function SaleEditor({ initialProductId, onSaved }: {
  initialProductId?: string
  onSaved: (receipt: SaleReceipt) => void
}) {
  const { mutate } = useSWRConfig()
  const { toast } = useToast()
  const quote = useApiRequest()
  const sale = useApiRequest<RecordedSale, SaleBatch>()
  const [review, setReview] = useState<Review | null>(null)
  const form = useForm<SaleForm>({
    defaultValues: {
      channel: 'offline', receipt: '', payment: 'full', amount: '', name: '', phone: '', email: '', lines: [],
    },
  })

  const [lines, payment, amount] = useWatch({ control: form.control, name: ['lines', 'payment', 'amount'] })
  const summary = amounts({ lines, payment, amount })
  const busy = form.formState.isSubmitting || !!review

  function failure(error: unknown) {
    toast(error instanceof ApiError ? error.message : 'Unable to confirm this sale. Try again.', 'failure')
    if (!(error instanceof ApiError)) return

    let first = true
    for (const [path, messages] of Object.entries(error.fieldErrors ?? {})) {
      const field = saleField(path)
      if (field && messages.length) {
        form.setError(field, { message: messages[0] })
        if (first) requestAnimationFrame(() => form.setFocus(field))
        first = false
      }
    }
  }

  async function check(values: SaleForm) {
    if (busy || !values.lines.length) return
    if (!amounts(values).valid) {
      toast('Check the prices and quantities. The total must fit within 16 whole digits.', 'warning')
      return
    }

    try {
      const response = await quote.execute('post', '/api/cart/quote', { items: values.lines.map(line => line.item) })
      const lines = reviewedLines(response.data, values.lines)
      if (!lines) {
        toast('The product details could not be verified. Check the selections and try again.', 'warning')
        return
      }

      const key = crypto.randomUUID()
      const payload = salePayload(values, `EXT-${key.toUpperCase()}`)
      setReview({ form: { ...values, lines }, payload, key })
    } catch (error) {
      failure(error)
    }
  }

  async function confirm() {
    if (!review || sale.loading) return

    try {
      const result = await sale.execute('post', '/api/admin/inventory/sales', review.payload, {
        headers: { 'Idempotency-Key': review.key },
      })
      const receipt = receiptSchema.parse(result.data)
      if (receipt.reference !== review.payload.reference || receipt.lines.length !== review.payload.items.length) {
        throw new Error('Unexpected receipt')
      }

      onSaved(receipt)
      toast(result.message || 'External sale recorded.', 'success')
    } catch (error) {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408 &&
        (!review.uncertain || [404, 409, 422].includes(error.status))) {
        setReview(null)
      } else {
        setReview({ ...review, uncertain: true })
      }
      failure(error)
      return
    }

    try {
      await mutate(affected)
    } catch {
      toast('Sale saved. Refresh inventory to see updated counts.', 'warning')
    }
  }

  return (
    <FormProvider {...form}>
      <form noValidate autoComplete='off' onSubmit={form.handleSubmit(check)}>
        <fieldset disabled={busy} className='grid min-w-0 items-start gap-5 @5xl:grid-cols-3'>
          <div className='grid min-w-0 gap-5 @5xl:col-span-2'>
            <SaleLines initialProductId={initialProductId} />
            <SaleFields />
          </div>
          <aside className='grid min-w-0 gap-4 rounded-xl border p-5 @5xl:sticky @5xl:top-4'>
            <h2 className='font-medium'>Sale summary</h2>
            <p className='text-sm text-muted-foreground'>
              {summary.units} {summary.units === 1 ? 'piece' : 'pieces'} · {payment === 'full' ? 'Full payment' : 'Deposit'}
            </p>
            <SaleSummary values={summary} />
            <Button type='submit' disabled={busy || !lines.length} className='h-10'>
              {quote.loading ? 'Checking availability…' : 'Review sale'}
            </Button>
          </aside>
        </fieldset>
      </form>
      {review && (
        <SaleReview
          review={review}
          saving={sale.loading}
          edit={() => setReview(null)}
          confirm={confirm}
        />
      )}
    </FormProvider>
  )
}
