import { Boxes, CircleCheck, CircleOff, Clock3, PackageOpen, Truck } from 'lucide-react'
import { CustomerMetric as Metric } from '@/components/admin/customers/customer-metric'
import type { InventoryPage } from '@/types/admin-inventory'

const measures = [
  ['physical', 'Physical pieces', Boxes],
  ['available', 'Available pieces', CircleCheck],
  ['reserved', 'Reserved pieces', Clock3],
  ['supplier_products', 'Supplier products', Truck],
  ['low_stock_products', 'Low-stock products', PackageOpen],
  ['out_of_stock_products', 'Out-of-stock products', CircleOff],
] as const

export function InventorySummary({ summary }: { summary?: InventoryPage['summary'] }) {
  return (
    <section aria-label='Inventory totals across all matching products' className='flex flex-col gap-3'>
      <dl className='grid grid-cols-2 gap-3 @2xl:grid-cols-3 @6xl:grid-cols-6'>
        {measures.map(([key, label, icon]) => (
          <Metric
            key={key}
            label={label}
            icon={icon}
            value={summary?.[key].toLocaleString('en-NG')}
          />
        ))}
      </dl>
      <p className='text-sm text-muted-foreground'>
        Totals cover all matching products, including drafts and archived items. Low stock means 1–5 available pieces.
      </p>
    </section>
  )
}
