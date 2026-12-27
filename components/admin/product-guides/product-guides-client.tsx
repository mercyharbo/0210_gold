'use client'

import { Plus } from 'lucide-react'
import { useSWRConfig } from 'swr'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAdminAccess, useAdminProductGuides } from '@/hooks/use-admin-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { useStoreAdminProductGuides } from '@/stores/hooks/use-admin-product-guides'
import { useToast } from '@/stores/hooks/use-toast'
import { affectedGuideKey, guideKinds, guideLabels, guidePermissions, guideQuery, isGuideKind } from '@/lib/products/admin-guides'
import type { CatalogGuide } from '@/types/catalog'
import { ProductGuideForm, type GuideFormValues } from './product-guide-form'
import { ProductGuidePreview } from './product-guide-preview'
import { ProductGuidesLoading } from './product-guides-loading'
import { ProductGuidesTable } from './product-guides-table'

export function ProductGuidesClient() {
  const { kind, page, dialog, setKind, setPage, setDialog } = useStoreAdminProductGuides()
  const access = useAdminAccess()
  const permissions = guidePermissions(access.error ? undefined : access.data?.data)
  const query = permissions.view ? guideQuery(kind, page) : null
  const { data, error, isLoading, isValidating, mutate } = useAdminProductGuides(query)
  const { execute, loading } = useApiRequest<CatalogGuide, GuideFormValues>()
  const { cache, mutate: revalidate } = useSWRConfig()
  const { toast } = useToast()
  const denied = error && [401, 403].includes(error.status)
  const snapshot = denied || !permissions.view ? undefined : data?.data
  const guides = error ? undefined : snapshot
  const pending = !query || isLoading || isValidating || access.isValidating
  const canWrite = permissions.edit && !pending && !!guides && !loading
  const selected = dialog && dialog.mode !== 'create'
    ? snapshot?.items.find((guide) => guide.id === dialog.id) : undefined
  const formOpen = permissions.edit && !!snapshot && (dialog?.mode === 'create' || (dialog?.mode === 'edit' && !!selected))

  async function refreshAfterWrite() {
    try {
      await revalidate(affectedGuideKey)
      if ([...cache.keys()].some((key) => affectedGuideKey(key) && cache.get(key)?.error)) throw new Error('Refresh failed')
    } catch {
      toast('Guide saved, but refreshing failed. Refresh the list.', 'warning')
    }
  }

  async function save(values: GuideFormValues) {
    if (!canWrite || !formOpen || !dialog) throw new Error('Refresh the guide list before saving.')
    try {
      const response = dialog.mode === 'edit' && selected
        ? await execute('put', `/admin/product-guides/${encodeURIComponent(selected.id)}`, values)
        : await execute('post', '/admin/product-guides', values)
      toast(response.message || 'Product guide saved successfully.', 'success')
      setDialog(null)
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to save the product guide.', 'failure')
      throw failure
    }
    await refreshAfterWrite()
  }

  async function toggle(guide: CatalogGuide) {
    if (!canWrite || !guides.items.some((item) => item.id === guide.id)) return
    try {
      const response = await execute('put', `/admin/product-guides/${encodeURIComponent(guide.id)}`, {
        title: guide.title,
        kind: guide.kind,
        content_markdown: guide.content_markdown,
        is_active: !guide.is_active,
      })
      toast(response.message || 'Product guide updated successfully.', 'success')
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to update the product guide.', 'failure')
      return
    }
    await refreshAfterWrite()
  }

  if ((access.isLoading || isLoading) && !guides) return <ProductGuidesLoading />
  if (!permissions.view) return <ApiFeedback error message={access.error?.message || 'Product guides are unavailable.'} />

  return (
    <section className='flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader title='Product guides' description='Manage shared care, sizing and authenticity guides.' />
        {permissions.edit && (
          <Button disabled={!canWrite} className='h-10 bg-secondary px-4 text-primary-foreground'
            onClick={() => setDialog({ mode: 'create' })}>
            <Plus className='size-4' />Add guide
          </Button>
        )}
      </div>
      {error && <ApiFeedback error message={error.message} onRetry={() => void mutate().catch(() => undefined)} isRetrying={isValidating} />}
      <div className='flex flex-col gap-5'>
        <div className='w-full sm:max-w-xs'>
          <Select value={kind || '__all__'} disabled={loading}
            onValueChange={(value) => setKind(isGuideKind(value) ? value : '')}>
            <SelectTrigger size='md' className='w-full' aria-label='Filter guide type'><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value='__all__'>All guide types</SelectItem>
              {guideKinds.map((option) => (
                <SelectItem key={option} value={option}>{guideLabels[option]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {guides ? (
          <>
            {pending && <p aria-live='polite' className='text-xs text-gray-600'>Updating guides…</p>}
            <ProductGuidesTable guides={guides.items} disabled={loading || pending} canEdit={permissions.edit}
              onEdit={(guide) => setDialog({ mode: 'edit', id: guide.id })}
              onView={(guide) => setDialog({ mode: 'view', id: guide.id })}
              onToggle={(guide) => void toggle(guide)} />
            <div className='flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-4 text-xs'>
              <span>{guides.total} guides</span>
              <div className='flex items-center gap-3'>
                <Button variant='outline' size='sm' disabled={page === 1 || pending || loading} onClick={() => setPage(page - 1)}>Previous</Button>
                <span>Page {guides.page} of {Math.max(1, Math.ceil(guides.total / guides.page_size))}</span>
                <Button variant='outline' size='sm' disabled={page * guides.page_size >= guides.total || pending || loading} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
          </>
        ) : !error && <p className='text-sm'>Product guides could not be loaded.</p>}
      </div>
      {formOpen && (
        <ProductGuideForm key={selected?.id ?? 'new'} open guide={selected ?? null}
          onOpenChange={(open) => { if (!open) setDialog(null) }}
          onSubmit={save} loading={loading} disabled={!canWrite} />
      )}
      <Dialog open={dialog?.mode === 'view' && !!selected && !!guides} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className='max-h-[85vh] overflow-y-auto'>
          <DialogHeader><DialogTitle>{selected?.title}</DialogTitle></DialogHeader>
          {selected && <ProductGuidePreview markdown={selected.content_markdown} />}
        </DialogContent>
      </Dialog>
    </section>
  )
}
