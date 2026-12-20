'use client'

import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAdminCategories } from '@/hooks/use-admin-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { affectedCatalogKey } from '@/lib/catalog/cache'
import { useToast } from '@/stores/hooks/use-toast'
import type { CatalogCategory } from '@/types/catalog'
import { Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { useSWRConfig } from 'swr'
import { CategoriesTable } from './categories-table'
import { CategoriesLoading } from './categories-loading'

export function CategoriesClient() {
  const { data, error, isLoading } = useAdminCategories()
  const { cache, mutate } = useSWRConfig()
  const { toast } = useToast()
  const request = useApiRequest()
  const [search, setSearch] = useState('')
  const [deleting, setDeleting] = useState<CatalogCategory | null>(null)
  const deleteTrigger = useRef<HTMLButtonElement | null>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const query = search.trim().toLowerCase()
  const rows = (data?.data ?? []).filter(
    (category) => {
      const skuCode: unknown = 'sku_code' in category
        ? category.sku_code
        : null

      return (
        !query ||
        category.name.toLowerCase().includes(query) ||
        category.slug.toLowerCase().includes(query) ||
        (typeof skuCode === 'string' &&
          skuCode.toLowerCase().includes(query))
      )
    },
  )

  async function handleDeleteCategories() {
    if (!deleting || request.loading) return
    try {
      const response = await request.execute(
        'delete',
        `/admin/categories/${deleting.id}`,
      )
      // The deleted row disappears; return focus to search instead of its menu.
      deleteTrigger.current = null
      setDeleting(null)
      toast(response.message || 'Category deleted successfully.', 'success')
    } catch (failure) {
      toast(
        failure instanceof Error
          ? failure.message
          : 'Unable to delete the category.',
        'failure',
      )
      return
    }
    try {
      await mutate((key) => affectedCatalogKey(key, 'categories'))
      if (cache.get('/api/admin/categories')?.error)
        throw new Error('Refresh failed')
    } catch {
      toast(
        'Category deleted, but refreshing failed. Refresh the list.',
        'warning',
      )
    }
  }

  if (isLoading && !data) return <CategoriesLoading />

  return (
    <section className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader
          title='Categories'
          description='Organize your products into collections.'
        />
        <Button asChild className='h-10 bg-secondary px-4 text-primary-foreground hover:bg-primary'>
          <Link href='/admin/categories/new'>
            <Plus className='size-4' />
            Add category
          </Link>
        </Button>
      </div>

      {error && (
        <p role='alert' className='text-sm text-red-700'>
          {error.message}
        </p>
      )}

      <div className='flex flex-col gap-5'>
        <div className='relative w-full sm:max-w-xs'>
          <Search
            className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500'
            aria-hidden='true'
          />
          <Input
            ref={searchInput}
            aria-label='Search categories'
            placeholder='Search by name, slug or SKU code...'
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className='h-10 rounded-md bg-background pl-9'
          />
        </div>

        {data ? (
          <>
            <CategoriesTable
              categories={rows}
              query={query}
              disabled={request.loading}
              onDelete={(target, trigger) => {
                deleteTrigger.current = trigger
                setDeleting(target)
              }}
            />

            <p className='border-t border-border px-5 py-4 text-xs'>
              {rows.length} {rows.length === 1 ? 'category' : 'categories'}
              {query ? ' matching your search' : ''}
            </p>
          </>
        ) : (
          <p className='p-5 text-sm'>
            Categories could not be loaded. Please refresh to try again.
          </p>
        )}
      </div>

      <ConfirmDialog
        isOpen={!!deleting}
        onOpenChange={(open) => {
          if (!open && !request.loading) setDeleting(null)
        }}
        title='Delete category?'
        description={`Delete "${deleting?.name ?? ''}"? Categories used by products cannot be deleted.`}
        confirmText='Delete category'
        isPending={request.loading}
        onConfirm={() => void handleDeleteCategories()}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          const target = deleteTrigger.current?.isConnected
            ? deleteTrigger.current
            : searchInput.current
          target?.focus()
        }}
      />
    </section>
  )
}
