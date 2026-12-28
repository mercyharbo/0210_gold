import { optionLabel } from '@/lib/admin/inventory'
import type { InventoryItem } from '@/types/admin-inventory'

export const quantityColumns = [
  ['physical', 'Physical'],
  ['reserved', 'Reserved'],
  ['available', 'Available'],
] as const

type Counts = Pick<InventoryItem, 'physical' | 'reserved' | 'available'>

export function PieceCounts({ counts }: { counts: Counts }) {
  if (counts.physical === null) return null

  return (
    <dl className='grid grid-cols-3 gap-2'>
      {quantityColumns.map(([key, label]) => (
        <div key={key} className='flex flex-col gap-1 wrap-anywhere'>
          <dt className='text-xs text-muted-foreground'>{label}</dt>
          <dd className='font-medium tabular-nums'>{counts[key]?.toLocaleString('en-NG')}</dd>
        </div>
      ))}
    </dl>
  )
}

export function InventoryOptions({ product }: { product: InventoryItem }) {
  const supplier = product.availability_mode === 'supplier'
  const hasRanges = product.options.some((option) => option.max_weight_grams !== null)

  return (
    <div className='flex flex-col gap-3'>
      <p className='text-sm text-muted-foreground'>
        {supplier
          ? 'Supplier availability applies to all options.'
          : 'These pieces are included in the product total.'}
        {!supplier && hasRanges && ' Each weight range shares one stock count.'}
      </p>
      <ul className='grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3'>
        {product.options.map((option) => (
          <li key={option.id} className='flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-3'>
            <div className='flex flex-col gap-1 wrap-anywhere'>
              <span className='font-medium'>{optionLabel(option)}</span>
              {option.sku && <span className='text-xs text-muted-foreground'>{option.sku}</span>}
            </div>
            <PieceCounts counts={option} />
          </li>
        ))}
      </ul>
    </div>
  )
}
