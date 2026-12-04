'use client'

import type { Ref } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useAdminCategories } from '@/hooks/use-admin-endpoint'
import type { ProductListFilters } from '@/stores/admin-products-ui'
import { useStoreAdminProductFilter, useStoreAdminProductFilters } from '@/stores/hooks/use-admin-product-filters'
import { productLabelOptions } from '@/lib/products/product-options'

function ProductFilterSelect({ name, label, options }: {
  name: Exclude<keyof ProductListFilters, 'search' | 'page'>; label: string; options: { value: string; label: string }[]
}) {
  const { value, setFilter } = useStoreAdminProductFilter(name)

  return (
    <Field>
      <FieldLabel htmlFor={`product-filter-${name}`}>{label}</FieldLabel>
      <Select value={value || '__all__'} onValueChange={(selected) => setFilter(name, selected === '__all__' ? '' : selected)}>
        <SelectTrigger id={`product-filter-${name}`} size='md' className='w-full rounded-md'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {name !== 'sort' && <SelectItem value='__all__'>{name === 'availability' ? 'Any stock status' : `All ${label.toLowerCase()}`}</SelectItem>}
            {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  )
}

export function ProductFilters({ searchRef }: { searchRef: Ref<HTMLInputElement> }) {
  const { search, category, status, label, availability, sort, setFilter, reset } = useStoreAdminProductFilters()
  const categories = useAdminCategories()
  const activeCount = [category, status, label, availability, sort !== 'newest' ? sort : ''].filter(Boolean).length

  function retryCategories() {
    void categories.mutate().catch(() => undefined)
  }

  return (
    <div className='flex flex-wrap items-center justify-between gap-3'>
      <div className='relative w-full sm:max-w-xs'>
        <Search className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500' aria-hidden='true' />
        <Input
          ref={searchRef}
          aria-label='Search products'
          placeholder='Search products...'
          value={search}
          onChange={(event) => setFilter('search', event.target.value)}
          className='h-10 rounded-md bg-background pl-9'
        />
      </div>
      <Sheet>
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
            <SheetDescription>Filter and sort your catalog. Changes update the product list immediately.</SheetDescription>
          </SheetHeader>
          <FieldGroup className='min-h-0 flex-1 gap-5 overflow-y-auto p-6'>
            {categories.isLoading && !categories.data ? (
              <div role='status' aria-label='Loading category options' className='motion-reduce:[&_*]:animate-none'>
                <Skeleton aria-hidden='true' className='h-16 w-full' />
              </div>
            ) : (
              <ProductFilterSelect
                name='category'
                label='Categories'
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
              label='Statuses'
              options={['draft', 'active', 'archived'].map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))}
            />
            <ProductFilterSelect
              name='label'
              label='Labels'
              options={productLabelOptions.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))}
            />
            <ProductFilterSelect
              name='availability'
              label='Availability'
              options={[{ value: 'true', label: 'In stock' }, { value: 'false', label: 'Out of stock' }]}
            />
            <ProductFilterSelect
              name='sort'
              label='Sort products'
              options={[
                { value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' },
                { value: 'name', label: 'Name: A to Z' }, { value: 'name_desc', label: 'Name: Z to A' },
                { value: 'price_asc', label: 'Price: low to high' }, { value: 'price_desc', label: 'Price: high to low' },
                { value: 'stock_asc', label: 'Stock: low to high' }, { value: 'stock_desc', label: 'Stock: high to low' },
                { value: 'updated_desc', label: 'Recently updated' },
              ]}
            />
          </FieldGroup>
          <SheetFooter className='border-t border-border p-6'>
            <Button type='button' variant='outline' className='rounded-md' onClick={reset}>Reset filters</Button>
            <SheetClose asChild><Button type='button' className='rounded-md'>Done</Button></SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
