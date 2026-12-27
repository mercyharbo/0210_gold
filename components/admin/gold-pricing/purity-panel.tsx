import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { ConfirmDialog } from '../confirm-dialog'
import { useApiRequest } from '@/hooks/use-api-request'
import { formatKaratLabel } from '@/lib/products/product-options'
import { puritySchema } from '@/lib/validations/gold-rates'
import type { PricingRow } from '@/lib/pricing/gold-pricing'
import { useStoreGoldPricing } from '@/stores/hooks/use-admin-gold-pricing'
import { useToast } from '@/stores/hooks/use-toast'
import type { components } from '@/types/api-schema'
import type { CatalogPurity } from '@/types/catalog'

type Props = {
  owner: boolean
  rows: PricingRow[]
  choosing: boolean
  blocked: boolean
  saved: (message: string) => Promise<void>
}

export function PurityPanel({ owner, rows, choosing, blocked, saved }: Props) {
  const { open } = useStoreGoldPricing()
  const { toast } = useToast()
  const { execute, loading } = useApiRequest<CatalogPurity, components['schemas']['PurityBody']>()
  const [change, setChange] = useState<{ karat: string; enable: boolean } | null>(null)

  const bases = owner ? (['selling', 'supplier'] as const) : (['selling'] as const)
  const visible = choosing ? rows.filter((row) => row.enabled && (!row.selling || (owner && !row.supplier))) : rows
  const pending = rows.find((row) => row.karat === change?.karat && row.enabled !== change?.enable)

  async function confirm() {
    if (!change || !pending || blocked || loading) return

    try {
      const result = await execute('put', '/admin/gold-purities/' + change.karat, { is_active: change.enable })
      const value = puritySchema.parse(result.data)
      if (value.karat !== change.karat || value.is_active !== change.enable) {
        throw new Error('Check the saved purity before continuing.')
      }
      await saved(result.message || 'Gold purity saved.')
    } catch (error) {
      setChange(null)
      toast(error instanceof Error ? error.message : 'Unable to confirm the purity. Refresh to check.', 'failure')
    }
  }

  return (
    <Sheet open onOpenChange={(show) => { if (!show && !loading) open(null) }}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>{choosing ? 'Add rate' : 'Manage purities'}</SheetTitle>
          <SheetDescription>
            {choosing ? 'Choose a missing rate for an enabled purity.' : 'Enable only the purities you offer. Active products prevent disabling a purity they use.'}
          </SheetDescription>
        </SheetHeader>
        <ul className='divide-y px-4 text-sm'>
          {visible.map(({ karat, enabled, supplier, selling }) => (
            <li key={karat} className='flex flex-wrap items-center justify-between gap-2 py-3'>
              <span className='font-medium'>{formatKaratLabel(karat)}</span>
              {choosing ? (
                <div className='flex flex-wrap gap-2'>
                  {bases.map((basis) => (
                    !(basis === 'selling' ? selling : supplier) && (
                      <Button
                        key={basis}
                        variant='outline'
                        size='sm'
                        aria-label={'Add ' + karat + ' ' + basis + ' rate'}
                        disabled={blocked}
                        onClick={() => open({ karat, basis })}
                      >
                        {basis === 'selling' ? 'Selling' : 'Supplier'}
                      </Button>
                    )
                  ))}
                </div>
              ) : (
                <>
                  <span>{enabled ? 'Enabled' : 'Disabled'}</span>
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={blocked || loading}
                    aria-label={(enabled ? 'Disable ' : 'Enable ') + karat}
                    onClick={() => setChange({ karat, enable: !enabled })}
                  >
                    {enabled ? 'Disable' : 'Enable'}
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
        {!visible.length && (
          <div className='grid gap-3 px-4 text-sm'>
            <p>No missing rates. Enable another purity or edit an existing rate.</p>
            <Button onClick={() => open('purities')}>Manage purities</Button>
          </div>
        )}
        {change && pending && (
          <ConfirmDialog
            isOpen
            onOpenChange={(show) => { if (!show && !loading) setChange(null) }}
            title={(change.enable ? 'Enable ' : 'Disable ') + formatKaratLabel(change.karat) + '?'}
            description={change.enable
              ? 'This makes the purity available for product setup. Any existing valid selling rate will apply again.'
              : 'This hides the purity from selection. Its saved rates will be retained.'}
            confirmText={change.enable ? 'Enable purity' : 'Disable purity'}
            variant={change.enable ? 'default' : 'destructive'}
            isPending={loading || blocked}
            onConfirm={confirm}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}
