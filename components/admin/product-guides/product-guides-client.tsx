'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useSWRConfig } from 'swr'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAdminProductGuides } from '@/hooks/use-admin-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { useToast } from '@/stores/hooks/use-toast'
import type { CatalogGuide } from '@/types/catalog'
import { ProductGuideForm, type GuideFormValues } from './product-guide-form'
import { ProductGuidePreview } from './product-guide-preview'
import { ProductGuidesLoading } from './product-guides-loading'
import { ProductGuidesTable } from './product-guides-table'

export function ProductGuidesClient() {
  const [kind, setKind] = useState('')
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CatalogGuide | null>(null)
  const [viewing, setViewing] = useState<CatalogGuide | null>(null)
  const query = `kind=${kind}&page=${page}&page_size=24`.replace('kind=&', '')
  const { data, error, isLoading, isValidating, mutate } = useAdminProductGuides(query)
  const { execute, loading } = useApiRequest<CatalogGuide, GuideFormValues>()
  const { mutate: revalidate } = useSWRConfig()
  const { toast } = useToast()
  const guides = data?.data

  async function save(values: GuideFormValues) {
    try {
      const response = editing
        ? await execute('put', `/admin/product-guides/${editing.id}`, values)
        : await execute('post', '/admin/product-guides', values)
      toast(response.message || 'Product guide saved successfully.', 'success')
      setFormOpen(false)
      setEditing(null)
      await revalidate((key) => typeof key === 'string' && key.includes('/api/admin/product-guides'))
      await mutate()
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to save the product guide.', 'failure')
    }
  }

  async function toggle(guide: CatalogGuide) {
    try {
      const response = await execute('put', `/admin/product-guides/${guide.id}`, {
        title: guide.title,
        kind: guide.kind,
        content_markdown: guide.content_markdown,
        is_active: !guide.is_active,
      })
      toast(response.message || 'Product guide updated successfully.', 'success')
      await revalidate((key) => typeof key === 'string' && key.includes('/api/admin/product-guides'))
      await mutate()
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to update the product guide.', 'failure')
    }
  }

  if (isLoading && !guides) return <ProductGuidesLoading />

  return (
    <section className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader title='Product guides' description='Create reusable care instructions and sizing guides.' />
        <Button className='h-10 bg-secondary px-4 text-primary-foreground' onClick={() => { setEditing(null); setFormOpen(true) }}><Plus className='size-4' />Add guide</Button>
      </div>
      {error && <ApiFeedback error message={error.message} onRetry={() => void mutate()} isRetrying={isValidating} />}
      <div className='flex flex-col gap-5'>
        <div className='w-full sm:max-w-xs'>
          <Select value={kind || '__all__'} onValueChange={(value) => { setKind(value === '__all__' ? '' : value); setPage(1) }}>
            <SelectTrigger aria-label='Filter guide type'><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value='__all__'>All guide types</SelectItem><SelectItem value='care'>Care</SelectItem><SelectItem value='sizing'>Sizing</SelectItem></SelectContent>
          </Select>
        </div>
        {guides ? (
          <>
            <ProductGuidesTable guides={guides.items} disabled={loading} onEdit={(guide) => { setEditing(guide); setFormOpen(true) }} onView={setViewing} onToggle={(guide) => void toggle(guide)} />
            <div className='flex items-center justify-between border-t border-border px-5 py-4 text-xs'>
              <span>{guides.total} guides</span>
              <div className='flex items-center gap-3'>
                <Button variant='outline' size='sm' disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span>Page {guides.page} of {Math.max(1, Math.ceil(guides.total / guides.page_size))}</span>
                <Button variant='outline' size='sm' disabled={page * guides.page_size >= guides.total} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
          </>
        ) : !error && <p className='text-sm'>Product guides could not be loaded.</p>}
      </div>
      <ProductGuideForm open={formOpen} guide={editing} onOpenChange={setFormOpen} onSubmit={save} loading={loading} />
      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className='max-h-[85vh] overflow-y-auto'>
          <DialogHeader><DialogTitle>{viewing?.title}</DialogTitle></DialogHeader>
          {viewing && <ProductGuidePreview markdown={viewing.content_markdown} />}
        </DialogContent>
      </Dialog>
    </section>
  )
}
