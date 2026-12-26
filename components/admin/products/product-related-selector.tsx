'use client'

import Image from 'next/image'
import { useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { ArrowDown, ArrowUp, Package, Plus, Search, X } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useAdminProduct, useAdminProducts } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import type { ProductFormValues } from '@/lib/validations/admin-product'
import type { CatalogProduct } from '@/types/catalog'

const PAGE_SIZE = 12

export function ProductRelatedSelector({ currentProductId }: { currentProductId?: string }) {
  const { control, setValue, formState: { errors } } = useFormContext<ProductFormValues>()
  const selectedIds = useWatch({ control, name: 'related_product_ids' }) ?? []
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebouncedValue(search)

  const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE), sort: 'newest', status: 'active' })
  if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim())
  const results = useAdminProducts(params.toString())
  const pending = search !== debouncedSearch || results.isLoading
  const items = pending || results.error ? [] : (results.data?.data?.items ?? []).filter((item) => item.id !== currentProductId)
  const total = results.data?.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function addProduct(item: CatalogProduct) {
    if (selectedIds.includes(item.id) || selectedIds.length >= 12) return
    setValue('related_product_ids', [...selectedIds, item.id], { shouldDirty: true, shouldValidate: true })
  }

  function removeProduct(id: string) {
    setValue('related_product_ids', selectedIds.filter((item) => item !== id), { shouldDirty: true, shouldValidate: true })
  }

  function moveProduct(index: number, delta: number) {
    const target = index + delta
    if (target < 0 || target >= selectedIds.length) return
    const next = [...selectedIds]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    setValue('related_product_ids', next, { shouldDirty: true, shouldValidate: true })
  }

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Related products</h2></CardTitle>
      </CardHeader>
      <CardContent className='flex flex-col gap-5'>
        <div className='flex flex-col gap-2'>
          <FieldLabel htmlFor='related-product-search'>Search products</FieldLabel>
          <div className='relative'>
            <Search className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500' aria-hidden='true' />
            <Input
              id='related-product-search'
              maxLength={100}
              placeholder='Search active products by name or SKU'
              onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault() }}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              className='h-10 rounded-md pl-9'
            />
          </div>
          {results.error && (
            <ApiFeedback
              error
              message={results.error.message}
              onRetry={() => { void results.mutate().catch(() => undefined) }}
              isRetrying={results.isValidating}
            />
          )}
          <div className='flex max-h-60 flex-col divide-y divide-border overflow-y-auto rounded-md border border-border'>
            {pending && (
              <p className='px-3 py-4 text-xs text-gray-500'>Searching products…</p>
            )}
            {!pending && !results.error && items.length === 0 && (
              <p className='px-3 py-4 text-xs text-gray-600'>No matching products found.</p>
            )}
            {items.map((item) => {
              const alreadySelected = selectedIds.includes(item.id)
              return (
                <div key={item.id} className='flex items-center justify-between gap-3 px-3 py-2.5'>
                  <div className='flex min-w-0 items-center gap-3'>
                    {item.images[0] ? (
                      <Image src={item.images[0].url} alt={item.images[0].alt} width={36} height={36} className='size-9 shrink-0 rounded object-cover' />
                    ) : (
                      <span className='flex size-9 shrink-0 items-center justify-center rounded bg-gray-100'>
                        <Package className='size-4 text-gray-400' aria-hidden='true' />
                      </span>
                    )}
                    <div className='flex min-w-0 flex-col'>
                      <span className='truncate text-sm font-medium text-foreground'>{item.name}</span>
                      <span className='truncate text-xs text-gray-600'>
                        {item.sku?.trim() || 'SKU unavailable'} · {item.status}
                      </span>
                    </div>
                  </div>
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    disabled={alreadySelected || selectedIds.length >= 12}
                    onClick={() => addProduct(item)}
                  >
                    <Plus className='size-3.5' />
                    {alreadySelected ? 'Added' : 'Add'}
                  </Button>
                </div>
              )
            })}
          </div>
          {!pending && !results.error && totalPages > 1 && (
            <div className='flex items-center justify-between gap-2 text-xs text-gray-600'>
              <span>Page {page} of {totalPages}</span>
              <div className='flex gap-2'>
                <Button type='button' variant='outline' size='sm' disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button type='button' variant='outline' size='sm' disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>

        <div className='flex flex-col gap-2'>
          <div className='flex items-center justify-between gap-2'>
            <span className='text-sm font-medium text-foreground'>Selected products</span>
            <span className='text-xs text-gray-600 tabular-nums'>{selectedIds.length} of 12 selected</span>
          </div>
          {selectedIds.length === 0 ? (
            <p className='text-xs text-gray-600'>No related products selected yet.</p>
          ) : (
            <div className='flex flex-col gap-2'>
              {selectedIds.map((id, index) => {
                const known = items.find((item) => item.id === id)
                return (
                  <div key={id} className='flex items-center justify-between gap-2 rounded-md border border-border bg-gray-50 px-3 py-2'>
                    <div className='flex min-w-0 flex-col'>
                      <SelectedProduct id={id} item={known} />
                    </div>
                    <div className='flex shrink-0 items-center gap-1'>
                      <Button type='button' variant='ghost' size='icon-sm' disabled={index === 0} aria-label={`Move related product ${index + 1} up`} onClick={() => moveProduct(index, -1)}>
                        <ArrowUp className='size-4' />
                      </Button>
                      <Button type='button' variant='ghost' size='icon-sm' disabled={index === selectedIds.length - 1} aria-label={`Move related product ${index + 1} down`} onClick={() => moveProduct(index, 1)}>
                        <ArrowDown className='size-4' />
                      </Button>
                      <Button type='button' variant='ghost' size='icon-sm' aria-label={`Remove related product ${index + 1}`} onClick={() => removeProduct(id)}>
                        <X className='size-4' />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <FieldError>{errors.related_product_ids?.message}</FieldError>
        </div>
      </CardContent>
    </Card>
  )
}

function SelectedProduct({ id, item }: { id: string; item?: CatalogProduct }) {
  const detail = useAdminProduct(item ? null : id)
  const product = item ?? detail.data?.data

  if (detail.error) return <ApiFeedback error message={detail.error.message} onRetry={() => void detail.mutate()} />

  return (
    <>
      <span className='truncate text-sm font-medium text-foreground'>{product?.name ?? 'Loading product…'}</span>
      {product?.sku && <span className='truncate font-mono text-xs text-gray-600'>{product.sku}</span>}
    </>
  )
}
