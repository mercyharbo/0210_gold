'use client'

import { useState, type Ref } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { FieldGroup } from '@/components/ui/field'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useAdminCategories } from '@/hooks/use-admin-endpoint'
import type { ProductRanges } from '@/stores/admin-products-ui'
import { useStoreAdminProductFilters } from '@/stores/hooks/use-admin-product-filters'
import { productLabelOptions } from '@/lib/products/product-options'
import { countActiveProductFilters, validateProductRangeFilters } from '@/lib/validations/admin-product-filters'
import { ProductRangeFilter } from './product-range-filter'
import { ProductFilterSelect } from './product-filter-select'

export function ProductFilters({ searchRef, fieldErrors }: {
  searchRef: Ref<HTMLInputElement>
  fieldErrors?: Record<string, string[]>
}) {
  const filters = useStoreAdminProductFilters()
  const { search, setFilter, applyRanges, reset } = filters
  const [draft, setDraft] = useState<ProductRanges | null>(null)
  const { minPrice, maxPrice, stockMin, stockMax } = draft ?? filters
  const categories = useAdminCategories()
  const activeCount = countActiveProductFilters(filters)
  const ranges = validateProductRangeFilters(draft ?? filters)

  function serverError(key: string) {
    if (draft) return null
    return fieldErrors?.[key]?.[0] ?? fieldErrors?.[`query.${key}`]?.[0] ?? null
  }

  function changeRange(name: keyof ProductRanges, value: string) {
    const next = { minPrice, maxPrice, stockMin, stockMax, [name]: value }
    setDraft(applyRanges(next) ? null : next)
  }

  function clearFilters() {
    setDraft(null)
    reset()
  }

  function retryCategories() {
    void categories.mutate().catch(() => undefined)
  }

  return (
    <div className='flex flex-wrap items-center justify-between gap-3'>
      <div className='relative w-full sm:max-w-xs'>
        <Search className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500' aria-hidden='true' />
        <Input
          ref={searchRef}
          aria-label='Search by product name or SKU'
          placeholder='Search by product name or SKU'
          maxLength={100}
          value={search}
          onChange={(event) => setFilter('search', event.target.value)}
          className='h-10 rounded-md bg-background pl-9'
        />
      </div>
      <Sheet onOpenChange={(open) => { if (!open) setDraft(null) }}>
        <SheetTrigger asChild>
          <Button type='button' variant='outline' className='h-10 rounded-md'>
            <SlidersHorizontal aria-hidden='true' data-icon='inline-start' />
            Filters{activeCount > 0 ? ` (${activeCount})` : ''}
          </Button>
        </SheetTrigger>
        <SheetContent
          side='right'
          className='gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md motion-reduce:animate-none motion-reduce:transition-none'
          overlayClassName='motion-reduce:animate-none'
        >
          <SheetHeader className='gap-2 border-b border-border p-6'>
            <SheetTitle>Filter products</SheetTitle>
            <SheetDescription>Filter and sort your catalog. Valid changes update the product list automatically.</SheetDescription>
          </SheetHeader>
          <FieldGroup className='min-h-0 flex-1 gap-5 overflow-y-auto p-6'>
            {categories.isLoading && !categories.data ? (
              <div role='status' aria-label='Loading category options' className='motion-reduce:[&_*]:animate-none'>
                <Skeleton aria-hidden='true' className='h-16 w-full' />
              </div>
            ) : (
              <ProductFilterSelect
                name='category'
                label='Category'
                allLabel='All categories'
                options={(categories.data?.data ?? []).map((category) => ({ value: category.slug, label: category.name }))}
              />
            )}
            {categories.error && (
              <ApiFeedback
                error
                message={categories.error.message}
                onRetry={retryCategories}
                isRetrying={categories.isValidating}
              />
            )}
            <ProductFilterSelect
              name='status'
              label='Publication status'
              allLabel='All statuses'
              options={['active', 'draft', 'archived'].map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))}
            />
            <ProductFilterSelect
              name='label'
              label='Product label'
              allLabel='All labels'
              options={productLabelOptions.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))}
            />
            <ProductRangeFilter
              idPrefix='product-filter-price'
              legend='Price range (₦)'
              minLabel='Minimum price'
              maxLabel='Maximum price'
              minPlaceholder='0'
              maxPlaceholder='No limit'
              minValue={minPrice}
              maxValue={maxPrice}
              minError={ranges.price.minError ?? serverError('min_price')}
              maxError={ranges.price.maxError ?? serverError('max_price')}
              inputMode='decimal'
              onMinChange={(value) => changeRange('minPrice', value)}
              onMaxChange={(value) => changeRange('maxPrice', value)}
            />
            <ProductFilterSelect
              name='availability'
              label='Availability'
              allLabel='Any availability'
              helperText='Availability includes owned inventory and products available through a supplier.'
              options={[{ value: 'true', label: 'Available' }, { value: 'false', label: 'Unavailable' }]}
            />
            <ProductRangeFilter
              idPrefix='product-filter-stock'
              legend='Recorded stock'
              minLabel='Minimum stock'
              maxLabel='Maximum stock'
              minPlaceholder='0'
              maxPlaceholder='No limit'
              minValue={stockMin}
              maxValue={stockMax}
              minError={ranges.stock.minError ?? serverError('stock_min')}
              maxError={ranges.stock.maxError ?? serverError('stock_max')}
              helperText='Recorded physical quantity before active reservations. Supplier-backed products may show zero stock while available.'
              inputMode='numeric'
              onMinChange={(value) => changeRange('stockMin', value)}
              onMaxChange={(value) => changeRange('stockMax', value)}
            />
            <ProductFilterSelect
              name='sort'
              label='Sort products'
              options={[
                { value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' },
                { value: 'name', label: 'Name A–Z' }, { value: 'name_desc', label: 'Name Z–A' },
                { value: 'price_asc', label: 'Price low to high' }, { value: 'price_desc', label: 'Price high to low' },
                { value: 'stock_asc', label: 'Stock low to high' }, { value: 'stock_desc', label: 'Stock high to low' },
                { value: 'updated_desc', label: 'Recently updated' },
              ]}
            />
          </FieldGroup>
          <SheetFooter className='border-t border-border p-6'>
            <Button type='button' variant='outline' className='rounded-md' onClick={clearFilters}>Reset filters</Button>
            {ranges.hasErrors && (
              <p role='status' className='text-xs text-destructive'>
                Correct the range to apply it. Closing discards invalid entries.
              </p>
            )}
            <SheetClose asChild>
              <Button type='button' disabled={ranges.hasErrors} className='rounded-md'>Done</Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
