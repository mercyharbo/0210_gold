'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useSWRConfig } from 'swr'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAdminAccess, useAdminGoldMarket } from '@/hooks/use-admin-endpoint'
import { pricingKey } from '@/lib/catalog/cache'
import { wat } from '@/lib/pricing/gold-pricing'
import { useStoreGoldPricing } from '@/stores/hooks/use-admin-gold-pricing'
import { useToast } from '@/stores/hooks/use-toast'
import { GoldPricingLoading } from '../loading'
import { MarketOverview } from './market-overview'
import { MarketEditor } from './market-editor'

export function MarketRates() {
  const access = useAdminAccess()
  const owner = !access.error && access.data?.data?.role === 'super_admin'
  const [checkedAt, setCheckedAt] = useState<string | null>(null)
  const market = useAdminGoldMarket(owner, () => setCheckedAt(new Date().toISOString()))
  const { marketKarat, reviewMarket } = useStoreGoldPricing()
  const { mutate, cache } = useSWRConfig()
  const { toast } = useToast()
  const [now, setNow] = useState(() => Date.now())

  const error = access.error || market.error
  const data = owner && ![401, 403].includes(error?.status ?? 0) ? market.data?.data : undefined
  const expired = !!data && Date.parse(data.expires_at) <= now
  const blocked = expired || !!error || market.isValidating
  const selected = data?.choices.find((row) => row.karat === marketKarat)

  useEffect(() => () => reviewMarket(null), [reviewMarket])

  useEffect(() => {
    if (!data) return
    const delay = expired ? 30000 : Math.min(30000, Math.max(1, Date.parse(data.expires_at) - Date.now()))
    const timer = setTimeout(() => setNow(Date.now()), delay)
    return () => clearTimeout(timer)
  }, [data, now, expired])

  async function refresh() {
    setNow(Date.now())
    if (owner) await market.mutate()
    else await access.mutate()
  }

  async function saved(message: string) {
    reviewMarket(null)
    toast(message, 'success')
    try {
      await mutate(pricingKey)
      if ([...cache.keys()].some((key) => pricingKey(key) && cache.get(key)?.error)) {
        throw new Error('Refresh failed')
      }
    } catch {
      toast('Rate approved. Refresh to check the latest prices.', 'warning')
    }
  }

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <Link href='/admin/gold-pricing' className='w-fit text-sm underline underline-offset-4'>
        Back to Gold pricing
      </Link>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <AdminPageHeader
          title='Market rates'
          description='Compare stored market references with supplier costs. Only an approved selling rate changes product prices.'
        />
        <Button variant='outline' disabled={market.isValidating || !owner} onClick={() => void refresh().catch(() => undefined)}>
          {market.isValidating ? 'Refreshing…' : 'Refresh saved rates'}
        </Button>
      </div>
      {error && (
        <ApiFeedback
          error
          message={error.message}
          isRetrying={market.isValidating}
          onRetry={() => void refresh().catch(() => undefined)}
        />
      )}
      {!data && !error && <GoldPricingLoading />}
      {data && (
        <>
          <div className='flex flex-wrap justify-between gap-2 text-sm text-gray-600'>
            {checkedAt && <p>Last checked · {wat(checkedAt)}</p>}
            <a href='https://www.exchangerate-api.com' className='underline underline-offset-4' target='_blank' rel='noreferrer'>
              Rates By Exchange Rate API
            </a>
          </div>
          {(expired || error) && <p role='status'>Saved values are for reference only. A fresh review is required.</p>}
          <MarketOverview data={data} now={now} blocked={blocked} />
          {selected && (
            <MarketEditor
              key={selected.karat}
              row={selected}
              markup={data.default_markup_percent}
              blocked={blocked}
              expired={expired}
              refresh={refresh}
              saved={saved}
            />
          )}
        </>
      )}
    </div>
  )
}
