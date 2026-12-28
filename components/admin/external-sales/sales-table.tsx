import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { SaleBreakdown } from '@/components/admin/record-sale/sale-summary'
import { channels, statuses } from '@/lib/admin/sale-history'
import { formatServerMoney } from '@/lib/commerce/money'
import { wat } from '@/lib/pricing/gold-pricing'
import type { HistorySale } from '@/lib/validations/admin-sales'
import { useSaleSelection } from '@/stores/hooks/use-sale-history'

const amounts = [
  ['total', 'Total'],
  ['collected', 'Collected'],
  ['balance_due', 'Balance due'],
] as const

function SaleDetails({ sale }: { sale: HistorySale }) {
  const { selectedId, selectSale } = useSaleSelection()
  const reversed = sale.status === 'cancelled' || sale.status === 'returned'

  return (
    <Sheet open={selectedId === sale.id} onOpenChange={open => selectSale(open ? sale.id : null)}>
      <SheetTrigger asChild>
        <Button
          variant='outline'
          className='h-10 w-full @5xl:w-auto'
          aria-label={`View details for ${sale.reference}`}
        >
          View details
        </Button>
      </SheetTrigger>
      <SheetContent className='gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg'>
        <SheetHeader className='border-b p-5'>
          <SheetTitle className='wrap-anywhere'>{sale.reference}</SheetTitle>
          <SheetDescription>
            {channels[sale.channel]} · {wat(sale.created_at)} · {statuses[sale.status]}
          </SheetDescription>
        </SheetHeader>
        <div className='flex min-h-0 flex-col gap-5 overflow-y-auto p-5 text-sm'>
          {sale.customer?.name && <p className='wrap-anywhere'>Customer · {sale.customer.name}</p>}
          <SaleBreakdown sale={sale} />
          {reversed && (
            <p className='text-muted-foreground'>
              This sale is excluded from totals. The amount collected shows previous payments and does not confirm a refund.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function SaleRow({ sale }: { sale: HistorySale }) {
  const units = sale.lines.reduce((total, line) => total + line.quantity, 0)
  const extra = sale.lines.length - 1
  const status = statuses[sale.status]

  return (
    <tr className='grid gap-3 rounded-xl border p-4 wrap-anywhere @5xl:table-row @5xl:rounded-none @5xl:border-x-0'>
      <th scope='row' className='text-left font-normal @5xl:p-3'>
        <div className='grid gap-1'>
          <span className='font-medium'>{sale.reference}</span>
          {sale.customer?.name && <span>{sale.customer.name}</span>}
          <time className='text-muted-foreground' dateTime={sale.created_at}>{wat(sale.created_at)}</time>
        </div>
      </th>
      <td className='@5xl:p-3'>
        <div className='grid gap-1'>
          <span>{sale.lines[0].snapshot.name}{extra > 0 && ` + ${extra} more`}</span>
          <span className='text-muted-foreground'>{units} {units === 1 ? 'piece' : 'pieces'}</span>
        </div>
      </td>
      <td className='@5xl:p-3'>
        <div className='flex flex-wrap items-center justify-between gap-2 @5xl:flex-col @5xl:items-start'>
          <span>{channels[sale.channel]}</span>
          <span className='rounded-md bg-muted px-2 py-1 text-xs font-medium'>{status}</span>
        </div>
      </td>
      {amounts.map(([key, label]) => (
        <td
          key={key}
          className='flex flex-wrap justify-between gap-2 tabular-nums @5xl:table-cell @5xl:p-3 @5xl:text-right'
        >
          <span aria-hidden='true' className='text-muted-foreground @5xl:hidden'>{label}</span>
          <span className={key === 'balance_due' && sale.status === 'deposit' ? 'font-semibold text-primary' : undefined}>
            {formatServerMoney(sale[key])}
          </span>
        </td>
      ))}
      <td className='@5xl:p-3 @5xl:text-right'>
        <SaleDetails sale={sale} />
      </td>
    </tr>
  )
}

export function SalesTable({ items }: { items: HistorySale[] }) {
  return (
    <div className='min-w-0 @5xl:rounded-xl @5xl:border'>
      <table aria-label='External sales' className='block w-full table-fixed text-left text-sm @5xl:table'>
        <thead className='sr-only bg-muted text-muted-foreground @5xl:not-sr-only @5xl:table-header-group'>
          <tr>
            <th scope='col' className='w-1/5 p-3 font-medium'>Sale</th>
            <th scope='col' className='p-3 font-medium'>Products</th>
            <th scope='col' className='p-3 font-medium'>Channel and status</th>
            {amounts.map(([key, label]) => (
              <th key={key} scope='col' className='p-3 text-right font-medium'>{label}</th>
            ))}
            <th scope='col' className='w-32 p-3'><span className='sr-only'>Actions</span></th>
          </tr>
        </thead>
        <tbody className='grid gap-3 @5xl:table-row-group'>
          {items.map(sale => <SaleRow key={sale.id} sale={sale} />)}
        </tbody>
      </table>
    </div>
  )
}
