import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { formatServerMoney } from '@/lib/commerce/money'
import { difference } from '@/lib/pricing/market'
import { goldRateSchema } from '@/lib/validations/gold-rates'
import { useToast } from '@/stores/hooks/use-toast'
import type { CatalogRate } from '@/types/catalog'
import type { MarketApproval, MarketPreview } from '@/types/gold-market'

type Props = {
  preview: MarketPreview
  blocked: boolean
  edit: () => void
  refresh: () => Promise<void>
  setApproving: (busy: boolean) => void
  saved: (message: string) => Promise<void>
}

export function MarketConfirmation({ preview, blocked, edit, refresh, setApproving, saved }: Props) {
  const { execute, loading } = useApiRequest<CatalogRate, MarketApproval>()
  const { toast } = useToast()
  const [accepted, setAccepted] = useState(false)

  const { proposal, warnings } = preview
  const disabled = loading || blocked || (warnings.length > 0 && !accepted)

  async function approve() {
    if (disabled) return
    setApproving(true)
    try {
      const response = await execute('post', '/admin/gold-market/approve', {
        ...proposal,
        confirmed_rate: preview.selling_rate,
        acknowledge_warnings: accepted,
      })
      const result = goldRateSchema.safeParse(response.data)
      if (!result.success || result.data.karat !== proposal.karat || result.data.basis !== 'selling'
          || formatServerMoney(result.data.rate) !== formatServerMoney(preview.selling_rate)
          || !result.data.expires_at || !result.data.revision || result.data.revision === proposal.expected_revision) {
        throw new Error('Unable to confirm the approval. Refresh rates before trying again.')
      }
      await saved(response.message || 'Gold selling rate approved.')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Unable to confirm approval.', 'failure')
      if (!(error instanceof ApiError) || error.status === 409 || error.status === 0 || error.status >= 500) {
        edit()
        await refresh().catch(() => undefined)
      }
    } finally {
      setApproving(false)
    }
  }

  return (
    <section className='grid min-w-0 gap-4 wrap-anywhere' aria-label='Confirm selling rate'>
      <div role='status' className='grid gap-1'>
        <h3 className='font-medium'>Proposed selling rate</h3>
        <p className='text-xl font-semibold'>{formatServerMoney(preview.selling_rate)}</p>
        <p>{proposal.basis === 'custom' ? 'Custom rate' : proposal.markup_percent + '% markup on ' + proposal.basis + ' rate'}</p>
        {preview.change !== null && <p>Change · {difference(preview.change)} ({preview.change_percent}%)</p>}
        <p>Gross spread · {difference(preview.gross_spread)}</p>
        <p className='text-xs text-gray-600'>Gross spread excludes packaging, delivery, fees and other expenses.</p>
      </div>
      {warnings.length > 0 && (
        <div className='grid gap-3 rounded-lg border p-3'>
          <ul className='grid list-disc gap-2 ps-4'>
            {warnings.map((warning) => <li key={warning}>{warning}</li>)}
          </ul>
          <label className='flex items-start gap-2 font-medium'>
            <input
              type='checkbox'
              className='size-5 shrink-0 accent-primary'
              checked={accepted}
              disabled={loading}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            I have reviewed these warnings and accept this rate.
          </label>
        </div>
      )}
      <p>Approval updates eligible product prices immediately. Review after 24 hours. The rate expires after 48 hours. Existing orders stay unchanged.</p>
      <Button disabled={disabled} onClick={approve}>{loading ? 'Approving…' : 'Approve selling rate'}</Button>
      <Button variant='outline' disabled={loading} onClick={edit}>Edit proposal</Button>
    </section>
  )
}
