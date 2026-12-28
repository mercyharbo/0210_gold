import { useId, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAdminAccess } from '@/hooks/use-admin-endpoint'
import { useStoreAdminInventory } from '@/stores/hooks/use-admin-inventory'
import { canAdjust } from '@/lib/admin/stock-adjustment'
import { inventoryStates } from '@/lib/admin/inventory'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import type { InventoryItem } from '@/types/admin-inventory'
import { InventoryOptions, PieceCounts, quantityColumns } from './inventory-options'

type RowProps = {
  product: InventoryItem
  linkProducts: boolean
  canRecord: boolean
  adjust?: (id: string) => void
}

function InventoryRow({ product, linkProducts, canRecord, adjust }: RowProps) {
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const count = product.options.length
  const source = product.availability_mode === 'supplier' ? 'Supplier-backed' : 'Owned stock'
  const state = inventoryStates[product.availability]
  const available = product.availability_mode === 'supplier'
    ? product.availability === 'supplier_available'
    : (product.available ?? 0) > 0
  const showAdjust = adjust && product.availability_mode === 'owned_stock'
  const showSale = canRecord && product.status === 'active' && available
  const badge = <StatusBadge status={product.availability} label={state.label} tone={state.tone} />
  const Icon = expanded ? ChevronUp : ChevronDown

  return (
    <>
      <TableRow>
        <TableCell className='whitespace-normal'>
          <div className='flex min-w-0 flex-col items-start gap-2 wrap-anywhere'>
            {linkProducts ? (
              <Link
                href={`/admin/products/${encodeURIComponent(product.id)}`}
                className='font-medium text-primary hover:underline focus-visible:underline'
              >
                {product.name}
              </Link>
            ) : (
              <span className='font-medium'>{product.name}</span>
            )}
            <span className='text-xs text-muted-foreground'>
              {[product.sku, product.category.name, product.status === 'active' ? '' : product.status]
                .filter(Boolean).join(' · ')}
            </span>
            <div className='flex w-full flex-col gap-3 @4xl:hidden'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                {source}
                {badge}
              </div>
              <PieceCounts counts={product} />
            </div>
            {(count > 0 || showSale || showAdjust) && (
              <div className='flex flex-wrap gap-2'>
                {count > 0 && (
                  <Button
                    type='button'
                    variant='outline'
                    className='h-9'
                    aria-expanded={expanded}
                    aria-controls={expanded ? detailsId : undefined}
                    aria-label={`${expanded ? 'Hide' : 'Show'} options for ${product.name}`}
                    onClick={() => setExpanded(!expanded)}
                  >
                    <Icon aria-hidden='true' />
                    {count} {count === 1 ? 'option' : 'options'}
                  </Button>
                )}
                {showAdjust && (
                  <Button
                    type='button'
                    variant='outline'
                    className='h-9'
                    aria-label={`Adjust stock for ${product.name}`}
                    onClick={() => adjust(product.id)}
                  >
                    Adjust stock
                  </Button>
                )}
                {showSale && (
                  <Button asChild variant='outline' className='h-9'>
                    <Link
                      href={`/admin/inventory/record-sale?product_id=${encodeURIComponent(product.id)}`}
                      aria-label={`Record sale for ${product.name}`}
                      prefetch={false}
                    >
                      Record sale
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </div>
        </TableCell>
        <TableCell className='hidden @4xl:table-cell'>{source}</TableCell>
        {quantityColumns.map(([key]) => (
          <TableCell
            key={key}
            className='hidden text-right tabular-nums whitespace-normal wrap-anywhere @4xl:table-cell'
          >
            {product[key]?.toLocaleString('en-NG') ?? <span aria-label='Not applicable'>—</span>}
          </TableCell>
        ))}
        <TableCell className='hidden @4xl:table-cell'>{badge}</TableCell>
      </TableRow>
      {expanded && count > 0 && (
        <TableRow id={detailsId} className='bg-muted/40'>
          <TableCell colSpan={6} className='whitespace-normal'>
            <InventoryOptions product={product} />
          </TableCell>
        </TableRow>
      )}
    </>
  )
}

export function InventoryTable({ items }: { items: InventoryItem[] }) {
  const access = useAdminAccess()
  const { selectAdjustment } = useStoreAdminInventory()
  const grants = access.error ? undefined : access.data?.data
  const linkProducts = !access.error && canOpenAdminPage(access.data?.data, '/admin/products')
  const canRecord = !access.error && canOpenAdminPage(access.data?.data, '/admin/inventory/record-sale')

  return (
    <div className='overflow-hidden rounded-xl border bg-card'>
      <Table aria-label='Inventory by product' className='@4xl:table-fixed'>
        <TableHeader className='hidden bg-muted/40 @4xl:table-header-group'>
          <TableRow>
            <TableHead scope='col'>Product</TableHead>
            <TableHead scope='col' className='w-40'>Source</TableHead>
            {quantityColumns.map(([key, label]) => (
              <TableHead key={key} scope='col' className='w-28 text-right'>{label}</TableHead>
            ))}
            <TableHead scope='col' className='w-36'>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((product) => (
            <InventoryRow
              key={product.id}
              product={product}
              linkProducts={linkProducts}
              canRecord={canRecord}
              adjust={canAdjust(grants) ? selectAdjustment : undefined}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
