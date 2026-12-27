'use client'

import { useEffect, useState } from 'react'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useAdminAccess, useAdminGoldPurities, useAdminGoldRates } from '@/hooks/use-admin-endpoint'
import Link from 'next/link'
import { pricingKey } from '@/lib/catalog/cache'
import { pricingRows } from '@/lib/pricing/gold-pricing'
import { useStoreGoldPricing } from '@/stores/hooks/use-admin-gold-pricing'
import { useToast } from '@/stores/hooks/use-toast'
import { AdminPageHeader } from './admin-page-header'
import { GoldPricingLoading } from './gold-pricing/loading'
import { RateList } from './gold-pricing/rate-list'
import { PurityPanel } from './gold-pricing/purity-panel'
import { RateEditor } from './gold-pricing/rate-editor'

export function AdminGoldRates() {
  const access = useAdminAccess()
  const admin = access.data?.data
  const owner = admin?.role === 'super_admin'
  const allowed = !access.error && (owner || !!admin?.permissions.includes('gold_rates.view'))
  const editable = allowed && (owner || !!admin?.permissions.includes('gold_rates.update'))
  const rates = useAdminGoldRates(allowed)
  const purities = useAdminGoldPurities(allowed)
  const { panel, open, reset } = useStoreGoldPricing()
  const { cache, mutate } = useSWRConfig()
  const { toast } = useToast()
  const [now, setNow] = useState(() => Date.now())

  const error = access.error || rates.error || purities.error
  const restricted = error && [401, 403].includes(error.status)
  const busy = rates.isValidating || purities.isValidating
  const blocked = busy || !!error
  const records = rates.data?.data ?? []
  const visibleRates = owner ? records : records
    .filter((rate) => rate.basis === 'selling')
    .map((rate) => ({ ...rate, source_label: 'Selling rate' }))
  const rows = pricingRows(purities.data?.data ?? [], visibleRates, now)
  const selected = panel && typeof panel === 'object' ? rows.find((row) => row.karat === panel.karat) : null
  const ready = allowed && !restricted && rates.data?.data && purities.data?.data

  useEffect(() => reset, [reset])

  useEffect(() => {
    const next = Math.min(...(rates.data?.data ?? []).map((rate) =>
      rate.expires_at ? Date.parse(rate.expires_at) : Infinity).filter((time) => time > now))
    const timer = setTimeout(() => setNow(Date.now()), Math.min(60000, Math.max(1, next - Date.now())))
    return () => clearTimeout(timer)
  }, [rates.data, now])

  async function refresh() {
    setNow(Date.now())
    if (!allowed) {
      await access.mutate()
    } else {
      await Promise.all([rates.mutate(), purities.mutate()])
    }
  }

  async function saved(message: string) {
    open(null)
    toast(message, 'success')
    setNow(Date.now())
    try {
      await mutate(pricingKey)
      if ([...cache.keys()].some((key) => pricingKey(key) && cache.get(key)?.error)) {
        throw new Error('Refresh failed')
      }
    } catch {
      toast('Saved, but some prices could not be refreshed. Refresh before editing again.', 'warning')
    }
  }

  return (
    <div className='grid min-w-0 gap-6'>
      <AdminPageHeader
        title='Gold pricing'
        description='Selling rates include workmanship and profit. All rates are in NGN per gram.'
      />
      {error && <ApiFeedback error message={error.message} onRetry={() => void refresh().catch(() => undefined)} />}
      {!error && !ready && (
        admin && !allowed ? <p role='status'>You cannot view gold pricing.</p> : <GoldPricingLoading />
      )}
      {ready && (
        <>
          <div className='flex flex-wrap gap-2'>
            <Button variant='outline' disabled={busy} onClick={() => void refresh().catch(() => undefined)}>
              {busy ? 'Refreshing…' : 'Refresh'}
            </Button>
            <Button asChild variant='outline'>
              <Link href='/admin/gold-pricing/history'>Pricing history</Link>
            </Button>
            {owner && (
              <Button asChild variant='outline'>
                <Link href='/admin/gold-pricing/market-rates'>Market rates</Link>
              </Button>
            )}
            {owner && (
              <Button asChild variant='outline'>
                <Link href='/admin/gold-pricing/calculator'>Pricing calculator</Link>
              </Button>
            )}
            {editable ? (
              <>
                <Button variant='outline' disabled={blocked} onClick={() => open('purities')}>Manage purities</Button>
                <Button disabled={blocked} onClick={() => open('choose')}>Add rate</Button>
              </>
            ) : <p className='self-center text-sm'>View only</p>}
          </div>
          <RateList owner={owner} rows={rows} now={now} editable={editable} blocked={blocked} />
          {editable && (panel === 'purities' || panel === 'choose') && (
            <PurityPanel
              owner={owner}
              rows={rows}
              choosing={panel === 'choose'}
              blocked={blocked}
              saved={saved}
            />
          )}
          {editable && selected && panel && typeof panel === 'object' && (owner || panel.basis === 'selling') && (
            <RateEditor
              key={panel.karat + panel.basis}
              row={selected}
              basis={panel.basis}
              blocked={blocked}
              saved={saved}
              refresh={refresh}
            />
          )}
        </>
      )}
    </div>
  )
}
