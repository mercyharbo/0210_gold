'use client'

import Image from 'next/image'
import { useState } from 'react'
import { ChevronRight, Package, Plus } from 'lucide-react'
import { AdminRecordPagination } from '@/components/admin/customer-review-shared'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetHeader, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAdminSaleProducts } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { availability } from '@/lib/admin/sale-selection'
import type { DraftLine } from '@/types/admin-sales'
import { SaleOptions } from './sale-options'

type Props = {
  initialProductId?: string
  disabled: boolean
  onAdd: (line: DraftLine) => boolean
}

export function SalePicker({ initialProductId, disabled, onAdd }: Props) {
  const [open, setOpen] = useState(Boolean(initialProductId))
  const [productId, setProductId] = useState(initialProductId)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const search = useDebouncedValue(query.trim())
  const pending = !productId && search !== query.trim()
  const params = productId ? { product_id: productId } : { q: search, page }
  const { data, error, isValidating, mutate } = useAdminSaleProducts(open && !pending ? params : null)
  const results = !pending && !error ? data?.data : undefined
  const selected = productId && results?.items.find((product) => product.id === productId)

  function changeOpen(next: boolean) {
    setOpen(next)
    if (!next) {
      setQuery('')
      setPage(1)
      setProductId(undefined)
    }
  }

  function add(line: DraftLine) {
    if (onAdd(line)) changeOpen(false)
  }

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetTrigger asChild>
        <Button type='button' variant='outline' className='h-10' disabled={disabled}>
          <Plus aria-hidden='true' /> Add product
        </Button>
      </SheetTrigger>
      <SheetContent className='gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md'>
        <SheetHeader className='gap-1 border-b p-5'>
          <SheetTitle>Add product</SheetTitle>
          <SheetDescription>Select a published product and the pieces sold.</SheetDescription>
        </SheetHeader>
        <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5'>
          {productId ? (
            <Button type='button' variant='outline' className='h-10 self-start' onClick={() => setProductId(undefined)}>
              Choose another product
            </Button>
          ) : (
            <Input
              type='search'
              className='h-10'
              placeholder='Search by name or SKU'
              aria-label='Search products by name, SKU or variant SKU'
              maxLength={100}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
            />
          )}
          <ApiFeedback
            error
            message={error?.message}
            isRetrying={isValidating}
            onRetry={() => void mutate().catch(() => undefined)}
          />
          {!error && !results && <p role='status'>Loading products…</p>}
          {results && !results.items.length && (
            <p role='status'>{productId ? 'This product is no longer published.' : 'No matching products.'}</p>
          )}
          {selected && <SaleOptions key={selected.id} product={selected} onAdd={add} />}
          {!productId && results && (
            <>
              <ul className='divide-y'>
                {results.items.map((product) => {
                  const image = product.images[0]
                  const available = product.availability_mode === 'supplier'
                    ? product.supplier_available
                    : Boolean(product.available_stock)

                  return (
                    <li key={product.id}>
                      <button
                        type='button'
                        disabled={!available}
                        onClick={() => setProductId(product.id)}
                        className='flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60'
                      >
                        {image ? (
                          <Image src={image.url} alt='' width={56} height={56} className='size-14 rounded-md object-cover' />
                        ) : (
                          <Package className='size-10 shrink-0 text-muted-foreground' aria-hidden='true' />
                        )}
                        <span className='flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere'>
                          <span className='font-medium'>{product.name}</span>
                          <span className='text-xs text-muted-foreground'>
                            {[product.sku, availability(product)].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <ChevronRight aria-hidden='true' className='size-4 shrink-0' />
                      </button>
                    </li>
                  )
                })}
              </ul>
              {(results.page > 1 || results.total > results.page_size) && (
                <AdminRecordPagination
                  page={results.page}
                  pageSize={results.page_size}
                  total={results.total}
                  label='Product search pages'
                  onPageChange={setPage}
                  disabled={isValidating}
                />
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
