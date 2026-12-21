'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { useSWRConfig } from 'swr'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { Button } from '@/components/ui/button'
import { productPermissions, productListPending } from '@/lib/products/admin-list'
import { useAdminAccess, useAdminProducts } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useApiRequest } from '@/hooks/use-api-request'
import { useStoreAdminProductFilters } from '@/stores/hooks/use-admin-product-filters'
import { useToast } from '@/stores/hooks/use-toast'
import { ADMIN_PRODUCTS_PAGE_SIZE, adminProductsQuery } from '@/lib/products/admin-query'
import { hasActiveProductFilters } from '@/lib/validations/admin-product-filters'
import { affectedCatalogKey } from '@/lib/catalog/cache'
import type { CatalogProduct } from '@/types/catalog'
import { ProductFilters } from './product-filters'
import { ProductsTable } from './products-table'
import { ProductsLoading } from './products-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'

export function ProductsClient() {
  const filters = useStoreAdminProductFilters()
  const { setPage, reset } = filters
  const access = useAdminAccess()
  const permissions = productPermissions(access.error ? undefined : access.data?.data)
  const requestedQuery = adminProductsQuery(filters)
  const settledQuery = useDebouncedValue(requestedQuery)
  const activeFilters = hasActiveProductFilters(filters)
  const query = activeFilters ? settledQuery : requestedQuery
  const { data, error, isLoading, isValidating, mutate: refreshProducts } = useAdminProducts(query)
  const { cache, mutate } = useSWRConfig()
  const { execute, loading } = useApiRequest()
  const { toast } = useToast()
  const [deleting, setDeleting] = useState<CatalogProduct | null>(null)
  const deleteTrigger = useRef<HTMLButtonElement | null>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const products = error ? undefined : data?.data
  const pending = productListPending(requestedQuery, query, isLoading, isValidating)
  const canDelete = permissions.delete && !pending && !error &&
    products?.items.some((item) => item.id === deleting?.id)
  const pageSize = products?.page_size || ADMIN_PRODUCTS_PAGE_SIZE

  // A failed refresh or permission change must cancel any outstanding confirmation.
  if (deleting && !loading && !canDelete) setDeleting(null)

  async function handleDeleteProducts() {
    if (!deleting || loading || !canDelete) return
    try {
      const response = await execute('delete', `/admin/products/${encodeURIComponent(deleting.id)}`)
      deleteTrigger.current = null
      setDeleting(null)
      if (products?.items.length === 1 && filters.page > 1) setPage(filters.page - 1)
      toast(response.message || 'Product deleted successfully.', 'success')
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to delete the product.', 'failure')
      return
    }
    try {
      await mutate((key) => affectedCatalogKey(key, 'products'))
      if (cache.get(`/api/admin/products?${query}`)?.error) throw new Error('Refresh failed')
    } catch {
      toast('Product deleted, but refreshing failed. Refresh the list.', 'warning')
    }
  }

  if (isLoading && !products) return <ProductsLoading />

  return (
    <section className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <AdminPageHeader title='Products' description='Manage your catalog, pricing and product availability.' />
        {permissions.create && (
          <Button asChild className='h-10 bg-secondary px-4 text-primary-foreground hover:bg-primary'>
            <Link href='/admin/products/new'><Plus className='size-4' />Add product</Link>
          </Button>
        )}
      </div>
      {error && (
        <ApiFeedback
          error
          message={error.message}
          onRetry={() => { void refreshProducts().catch(() => undefined) }}
          isRetrying={isValidating}
        />
      )}
      <div className='flex flex-col gap-5'>
        <ProductFilters
          searchRef={searchInput}
          fieldErrors={pending ? undefined : error?.fieldErrors}
        />
        {pending && products && (
          <p aria-live='polite' className='text-xs text-gray-600'>Updating products…</p>
        )}
        {products ? (
          <>
            <ProductsTable
              products={products.items}
              disabled={loading || pending}
              permissions={permissions}
              hasActiveFilters={activeFilters}
              onClearFilters={reset}
              onDelete={(product, trigger) => {
                deleteTrigger.current = trigger
                setDeleting(product)
              }}
            />
            <div className='flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-4 text-xs'>
              <span>{products.total} {products.total === 1 ? 'product' : 'products'}</span>
              <div className='flex items-center gap-3'>
                <Button variant='outline' size='sm' disabled={filters.page === 1 || pending} onClick={() => setPage(filters.page - 1)}>Previous</Button>
                <span>Page {filters.page} of {Math.max(1, Math.ceil(products.total / pageSize))}</span>
                <Button variant='outline' size='sm' disabled={filters.page * pageSize >= products.total || pending} onClick={() => setPage(filters.page + 1)}>Next</Button>
              </div>
            </div>
          </>
        ) : !error && <p className='text-sm'>Products could not be loaded. Please refresh.</p>}
      </div>
      <ConfirmDialog
        isOpen={!!deleting && (loading || !!canDelete)}
        onOpenChange={(open) => { if (!open && !loading) setDeleting(null) }}
        title='Delete product?'
        description={`Delete "${deleting?.name ?? ''}"? Historical orders keep their product snapshots.`}
        confirmText='Delete product'
        isPending={loading}
        onConfirm={() => void handleDeleteProducts()}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          const target = deleteTrigger.current?.isConnected ? deleteTrigger.current : searchInput.current
          target?.focus()
        }}
      />
    </section>
  )
}
