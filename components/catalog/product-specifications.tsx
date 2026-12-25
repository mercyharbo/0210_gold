import {
  productLegacyDetails,
  productSpecifications,
} from '@/lib/catalog/product-information'
import type { CatalogProduct } from '@/types/catalog'

export function ProductSpecifications({ product }: { product: CatalogProduct }) {
  const specs = productSpecifications(product)
  const legacyDetails = productLegacyDetails(product.details)
  const note = typeof product.note === 'string' ? product.note.trim() : ''

  if (specs.length === 0 && legacyDetails.length === 0 && !note) return null

  return (
    <div className='flex min-w-0 flex-col gap-4'>
      {specs.length > 0 && (
        <dl className='grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-x-4 gap-y-2.5 text-sm'>
          {specs.map((spec) => (
            <div key={spec.label} className='col-span-2 grid grid-cols-subgrid items-baseline gap-x-4'>
              <dt className='text-gray-600'>{spec.label}</dt>
              <dd className='break-words font-medium text-foreground'>{spec.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {legacyDetails.length > 0 && (
        <ul className='flex list-disc flex-col gap-2 pl-5 text-sm leading-6 text-gray-700'>
          {legacyDetails.map((detail, index) => (
            <li key={`${index}-${detail}`} className='break-words'>
              {detail}
            </li>
          ))}
        </ul>
      )}

      {note && (
        <p className='whitespace-pre-line break-words text-sm leading-6 text-gray-700'>
          {note}
        </p>
      )}
    </div>
  )
}
