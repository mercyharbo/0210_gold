'use client'

import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useStoreCatalog } from '@/stores/hooks/use-store-catalog'
import { activeBrowseFilters, clearBrowseFilters, parseShopQuery, type BrowseQuery } from '@/lib/catalog/browse-query'
import { ShopFilterFields } from './shop-filter-fields'
import { generalSans } from '@/lib/fonts/storefront'
import type { CatalogCategory } from '@/types/catalog'
import type { BrowseCollection } from '@/lib/catalog/collection'

export function CatalogFilters({ query, categories, categoriesLoadError, busy, onApply, shop, collection }: {
  collection?: BrowseCollection
  shop: boolean
  query: BrowseQuery
  categories: CatalogCategory[]
  categoriesLoadError?: string
  busy: boolean
  onApply: (query: BrowseQuery) => void
}) {
  const { filtersOpen, setFiltersOpen } = useStoreCatalog()
  const form = useForm<BrowseQuery>({ defaultValues: query })
  const draft = useWatch({ control: form.control })

  const count = activeBrowseFilters(query, collection?.slug)
  const draftCount = activeBrowseFilters(draft, collection?.slug)

  useEffect(() => {
    if (filtersOpen) {
      form.reset(query)
    }
  }, [filtersOpen, query, form])

  const handleApplyFilters = form.handleSubmit((values) => {
    const next = { ...values, q: values.q.trim(), sort: query.sort, page: '1' }
    onApply(shop ? parseShopQuery(next) : next)
    setFiltersOpen(false)
  })

  function handleClearFilters() {
    const cleared = clearBrowseFilters(query, collection?.slug)

    form.reset(cleared)
    onApply(cleared)
    setFiltersOpen(false)
  }

  return (
    <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
      <SheetTrigger asChild>
        <Button variant='ghost' disabled={busy} className='gap-2 rounded-none px-0 text-base font-medium hover:bg-transparent'>
          Filters
          {count > 0 && <span className='text-xs text-primary'>{count}</span>}
        </Button>
      </SheetTrigger>

      <SheetContent
        overlayClassName='bg-secondary/50 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none motion-reduce:animate-none'
        className={`${generalSans.className} gap-0 border-0 bg-background p-6 text-foreground shadow-none
          data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-120
          motion-reduce:animate-none motion-reduce:transition-none`}
      >
        <SheetHeader className='p-0 pb-8'>
          <SheetTitle className='flex items-center gap-2 text-base [font-family:inherit]'>
            <span className='wrap-anywhere'>{collection ? `Filter ${collection.heading}` : 'Filters'}</span>
            <span className='font-normal text-gray-600'>{draftCount}</span>
          </SheetTitle>

          <SheetDescription className='sr-only'>Choose filters and select Show results to apply them.</SheetDescription>
        </SheetHeader>

        <form onSubmit={handleApplyFilters} className='flex min-h-0 flex-1 flex-col gap-8' aria-label='Filter products'>
          <div className='flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-1'>
            <Field>
              <FieldLabel htmlFor='catalog-search' className='text-sm font-normal'>Search</FieldLabel>

              <Input
                id='catalog-search'
                placeholder='Find a piece'
                maxLength={100}
                className='h-11 rounded-none border-0 bg-gray-100 text-base'
                aria-invalid={!!form.formState.errors.q}
                {...form.register('q', { maxLength: { value: 100, message: 'Use up to 100 characters.' } })}
              />

              <FieldError>{form.formState.errors.q?.message}</FieldError>
            </Field>

            {!collection && (
              <Field>
                <p id='catalog-collection-label' className='text-sm'>Collection</p>

                <ApiFeedback message={categoriesLoadError} error />

                <Controller
                  control={form.control}
                  name='category'
                  render={({ field }) => (
                    <div role='group' aria-labelledby='catalog-collection-label' className='flex flex-wrap gap-2'>
                      {[{ slug: '', name: 'All jewellery' }, ...categories].map((category) => (
                        <Button
                          key={category.slug}
                          ref={category.slug === '' ? field.ref : undefined}
                          type='button'
                          variant='ghost'
                          aria-pressed={field.value === category.slug}
                          onClick={() => field.onChange(category.slug)}
                          className={`h-auto min-h-9 max-w-full whitespace-normal break-words rounded-none px-2 py-1 text-left text-sm font-normal
                            ${field.value === category.slug ? 'bg-secondary text-primary-foreground hover:bg-secondary hover:text-primary-foreground' : 'bg-gray-200 text-foreground hover:bg-gray-300'}`}
                        >
                          {category.name}
                        </Button>
                      ))}
                    </div>
                  )}
                />
              </Field>
            )}
            {shop && <ShopFilterFields form={form} options={collection?.options} />}
          </div>

          <div className='flex flex-col gap-2'>
            <Button type='button' disabled={busy} onClick={handleClearFilters} className='h-11 rounded-none bg-secondary text-primary-foreground hover:bg-primary'>
              Clear filters
            </Button>

            <Button type='submit' disabled={busy} className='h-11 rounded-none bg-secondary text-primary-foreground hover:bg-primary'>
              Show results
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
