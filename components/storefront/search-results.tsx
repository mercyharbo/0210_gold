'use client'

import Image from 'next/image'

import { CatalogPriceLabel } from '@/components/catalog/price'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useCatalogSearch } from '@/hooks/use-catalog-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'

import Link from './navigation-link'

export function StorefrontSearchResults({ searchText, enabled }: {
  searchText: string
  enabled: boolean
}) {
  const search = searchText.trim()
  const debouncedSearch = useDebouncedValue(search)
  const { data, error, isLoading, isValidating, mutate } = useCatalogSearch(debouncedSearch, enabled)

  const pending = search !== debouncedSearch || isLoading
  const products = data?.data?.items

  return (
    <div className='flex flex-col gap-6 p-6' aria-busy={pending}>
      <h2 className='text-sm font-medium [font-family:inherit]'>
        {search ? 'Search results' : 'Explore our jewellery'}
      </h2>

      {pending ? (
        <p role='status' className='text-sm text-gray-600'>Searching…</p>
      ) : (
        <>
          <ApiFeedback
            message={error?.message}
            error
            onRetry={() => { void mutate() }}
            isRetrying={isValidating}
          />

          {products?.length === 0 && !error && (
            <p role='status' className='text-sm text-gray-600'>
              No jewellery found. Try another search.
            </p>
          )}

          <ul className='grid gap-6 md:grid-cols-2'>
            {products?.map((product) => (
              <li key={product.id}>
                <Link href={`/products/${product.slug}`} className='group flex gap-3'>
                  <div className='relative aspect-5/7 w-24 shrink-0 bg-gray-100'>
                    {product.images[0] && (
                      <Image
                        src={product.images[0].url}
                        alt={product.images[0].alt || product.name}
                        fill
                        sizes='96px'
                        className='object-cover'
                      />
                    )}
                  </div>
                  <div className='flex min-w-0 flex-col justify-between gap-4 py-1 text-sm'>
                    <h3 className='break-words font-medium group-hover:text-[#e10600] [font-family:inherit]'>{product.name}</h3>
                    <div className='flex flex-col gap-2'>
                      <CatalogPriceLabel price={product.display_price} starting={product.pricing_type === 'starting_from'} />
                      {product.stock === 0 && <p className='text-[#e10600]'>Out of stock</p>}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
