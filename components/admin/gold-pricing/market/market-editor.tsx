import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { formatServerMoney } from '@/lib/commerce/money'
import { wat } from '@/lib/pricing/gold-pricing'
import { proposalFor, sameSelection } from '@/lib/pricing/market'
import { formatKaratLabel } from '@/lib/products/product-options'
import { previewSchema, proposalForm, type ProposalValues } from '@/lib/validations/gold-market'
import { useStoreGoldPricing } from '@/stores/hooks/use-admin-gold-pricing'
import { useToast } from '@/stores/hooks/use-toast'
import type { MarketChoice, MarketPreview, MarketProposal } from '@/types/gold-market'
import { MarketConfirmation } from './market-confirmation'
import { ProposalFields } from './proposal-fields'

type Props = {
  row: MarketChoice
  markup: string
  blocked: boolean
  expired: boolean
  refresh: () => Promise<void>
  saved: (message: string) => Promise<void>
}

export function MarketEditor({ row, markup, blocked, expired, refresh, saved }: Props) {
  const { reviewMarket } = useStoreGoldPricing()
  const { toast } = useToast()
  const { execute, loading } = useApiRequest<MarketPreview, MarketProposal>()
  const [preview, setPreview] = useState<MarketPreview | null>(null)
  const [discard, setDiscard] = useState(false)
  const [approving, setApproving] = useState(false)
  const form = useForm<ProposalValues>({
    resolver: zodResolver(proposalForm),
    defaultValues: {
      basis: row.supplier_rate ? 'supplier' : '',
      markup_percent: markup,
      custom_rate: '',
    },
  })

  const changed = preview && !sameSelection(row, preview.proposal)
  const busy = loading || approving
  const dirty = form.formState.isDirty

  function close() {
    if (busy) return
    if (dirty || preview) setDiscard(true)
    else reviewMarket(null)
  }

  const submit = form.handleSubmit(async (values) => {
    if (busy || blocked || preview) return
    try {
      const proposal = proposalFor(row, values)
      const response = await execute('post', '/admin/gold-market/preview', proposal)
      const result = previewSchema.safeParse(response.data)
      if (!result.success || !sameSelection(row, result.data.proposal) || result.data.proposal.basis !== values.basis) {
        throw new Error('Unable to confirm the preview. Please refresh.')
      }
      setPreview(result.data)
    } catch (error) {
      if (error instanceof ApiError) {
        for (const name of ['basis', 'markup_percent', 'custom_rate'] as const) {
          const message = error.fieldErrors?.[name]?.[0]
          if (message) {
            form.setError(name, { message }, { shouldFocus: true })
            break
          }
        }
        if (error.status === 409) await refresh().catch(() => undefined)
      }
      toast(error instanceof Error ? error.message : 'Unable to preview this rate.', 'failure')
    }
  })

  return (
    <Sheet open onOpenChange={(show) => { if (!show) close() }}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>Review {formatKaratLabel(row.karat)} selling rate</SheetTitle>
          <SheetDescription>All amounts are per gram. Include workmanship, expenses and profit once.</SheetDescription>
        </SheetHeader>
        <div className='grid min-w-0 gap-5 px-4 pb-6 text-sm'>
          <dl className='grid gap-2 rounded-lg bg-gray-50 p-3 wrap-anywhere'>
            <dt>Market reference</dt>
            <dd className='font-medium'>{formatServerMoney(row.rate)}</dd>
            <dt>Supplier cost</dt>
            <dd className='font-medium'>{row.supplier_rate ? formatServerMoney(row.supplier_rate) : 'Unavailable'}</dd>
            {row.supplier_rate && <dd>Observed · {wat(row.supplier_observed_at)}</dd>}
            <dt>Last selling rate</dt>
            <dd className='font-medium'>{row.selling_rate ? formatServerMoney(row.selling_rate) : 'Missing'}</dd>
          </dl>
          {row.supplier_rate && (
            <p className='text-xs leading-5 text-gray-600'>
              Manual costs do not expire. Confirm this quote with your supplier before relying on it.
            </p>
          )}
          {blocked && (
            <div className='grid gap-2'>
              <p role='status'>{expired ? 'Reference expired. A fresh observation is required.' : 'Check the latest saved rates before continuing.'}</p>
              <Button variant='outline' disabled={busy} onClick={() => void refresh().catch(() => undefined)}>Refresh rates</Button>
            </div>
          )}
          {changed && <p role='alert'>Rates changed. Check the latest amounts and preview again.</p>}
          {preview && !changed ? (
            <MarketConfirmation
              preview={preview}
              blocked={blocked}
              saved={saved}
              setApproving={setApproving}
              edit={() => setPreview(null)}
              refresh={refresh}
            />
          ) : (
            <form className='grid gap-4' onSubmit={submit} noValidate>
              <ProposalFields form={form} supplierAvailable={!!row.supplier_rate} disabled={busy} />
              {changed ? (
                <Button type='button' onClick={() => setPreview(null)}>Review updated inputs</Button>
              ) : (
                <Button type='submit' disabled={busy || blocked}>{loading ? 'Calculating…' : 'Preview selling rate'}</Button>
              )}
            </form>
          )}
        </div>
        <ConfirmDialog
          isOpen={discard}
          onOpenChange={setDiscard}
          title='Discard this proposal?'
          description='Your pricing inputs will be lost.'
          confirmText='Discard'
          onConfirm={() => reviewMarket(null)}
        />
      </SheetContent>
    </Sheet>
  )
}
