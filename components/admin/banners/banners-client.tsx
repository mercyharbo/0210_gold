'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { Plus, RefreshCw, Search } from 'lucide-react'
import { useSWRConfig } from 'swr'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAdminBanners } from '@/hooks/use-admin-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { affectedCatalogKey } from '@/lib/catalog/cache'
import { filterBanners } from '@/lib/validations/admin-banner'
import { useStoreAdminBanners } from '@/stores/hooks/use-admin-banners'
import { useToast } from '@/stores/hooks/use-toast'
import { BannerCard } from './banner-card'
import { BannersLoading } from './banners-loading'

export function BannersClient() {
  const { data, error, isLoading, isValidating, mutate: refresh } = useAdminBanners()
  const { cache, mutate } = useSWRConfig()
  const { search, visibility, deletingId, setSearch, setVisibility, setDeletingId } = useStoreAdminBanners()
  const { execute, loading } = useApiRequest()
  const { toast } = useToast()
  const searchInput = useRef<HTMLInputElement>(null)
  const deleting = data?.data?.find((banner) => banner.id === deletingId)
  const restricted = error && [401, 403].includes(error.status)
  const rows = filterBanners(data?.data ?? [], search, visibility)

  function retry() {
    void refresh().catch(() => undefined)
  }

  async function handleDeleteBanner() {
    if (!deletingId || loading) return
    try {
      const response = await execute('delete', `/admin/banners/${encodeURIComponent(deletingId)}`)
      setDeletingId(null)
      toast(response.message || 'Banner deleted successfully.', 'success')
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to delete the banner.', 'failure')
      return
    }
    try {
      await mutate((key) => affectedCatalogKey(key, 'banners'))
      if (cache.get('/api/admin/banners')?.error) throw new Error('Refresh failed')
    } catch {
      toast('Banner deleted, but refreshing failed. Refresh the list.', 'warning')
    }
  }

  if (isLoading && !data) return <BannersLoading />

  return (
    <section className='flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader title='Banners' description='Manage the images and messages on your homepage.' />
        <div className='flex flex-wrap items-center gap-3'>
          <Button type='button' variant='outline' onClick={retry} className='h-10 rounded-md'>
            <RefreshCw className='size-4' />Refresh
          </Button>
          <Button asChild className='h-10 rounded-md'>
            <Link href='/admin/hero-banners/new'><Plus className='size-4' />Add banner</Link>
          </Button>
        </div>
      </div>
      {error && <ApiFeedback error message={error.message} onRetry={retry} isRetrying={isValidating} />}
      <div className='flex flex-col gap-3 sm:flex-row'>
        <div className='relative w-full sm:max-w-sm'>
          <Search aria-hidden='true' className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500' />
          <Input
            ref={searchInput}
            aria-label='Search banners by title'
            placeholder='Search banners...'
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className='h-10 rounded-md pl-9'
          />
        </div>
        <Select value={visibility} onValueChange={(value) => {
          if (value === 'all' || value === 'active' || value === 'inactive') setVisibility(value)
        }}>
          <SelectTrigger size='md' aria-label='Filter banner visibility' className='w-full rounded-md sm:w-44'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All banners</SelectItem>
            <SelectItem value='active'>Active</SelectItem>
            <SelectItem value='inactive'>Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {data && !restricted && (
        rows.length ? (
          <div className='grid min-w-0 gap-5 md:grid-cols-2 xl:grid-cols-3'>
            {rows.map((banner) => <BannerCard key={banner.id} banner={banner} disabled={loading} />)}
          </div>
        ) : (
          <div className='flex flex-col gap-2 rounded-lg border border-dashed border-border p-8 text-center'>
            <h2 className='text-base font-semibold'>{data.data?.length ? 'No matching banners' : 'No banners yet'}</h2>
            <p className='text-sm'>{data.data?.length ? 'Try another title or visibility filter.' : 'Add your first banner. It will stay inactive until you choose to publish it.'}</p>
          </div>
        )
      )}
      {!data && !error && <ApiFeedback message='Banner information is unavailable.' onRetry={retry} />}
      <ConfirmDialog
        isOpen={Boolean(deletingId) && !restricted}
        onOpenChange={(open) => { if (!open && !loading) setDeletingId(null) }}
        title='Delete banner?'
        description={`Delete “${deleting?.title ?? 'this banner'}”? It will be removed from the homepage. Its managed image is retained for existing cleanup.`}
        confirmText='Delete banner'
        isPending={loading}
        onConfirm={() => void handleDeleteBanner()}
        onCloseAutoFocus={(event) => { event.preventDefault(); searchInput.current?.focus() }}
      />
    </section>
  )
}
