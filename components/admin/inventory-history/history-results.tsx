import Link from 'next/link'
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight } from 'lucide-react'
import { CustomerMetric } from '@/components/admin/customers/customer-metric'
import { AdminRecordPagination } from '@/components/admin/customer-review-shared'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { kinds, type Channel, type Entry, type MovementPage } from '@/lib/admin/inventory-history'
import { reasons } from '@/lib/admin/stock-adjustment'
import { channels } from '@/lib/admin/sale-history'
import { formatServerMoney } from '@/lib/commerce/money'
import { wat } from '@/lib/pricing/gold-pricing'

export function HistoryLoading() {
  return (
    <section role='status' aria-label='Loading inventory history' className='grid gap-3 motion-reduce:[&_*]:animate-none'>
      <Skeleton className='h-10 w-44' />
      {[1, 2, 3].map(key => <Skeleton key={key} className='h-24 w-full' />)}
    </section>
  )
}

const names = { ...channels, website: 'Website' }

export function ChannelResults({ rows }: { rows: Channel[] }) {
  return (
    <section className='grid gap-4' aria-label='Gross collections by channel'>
      <div className='grid gap-3 @lg:grid-cols-2 @6xl:grid-cols-4'>
        {rows.map(row => (
          <div key={row.channel} className='grid gap-2 rounded-xl border p-5 wrap-anywhere'>
            <h2 className='text-sm font-medium'>{names[row.channel]}</h2>
            <p className='text-xl font-semibold tabular-nums'>{formatServerMoney(row.gross_collected)}</p>
            <p className='text-sm text-muted-foreground'>
              {row.receipts} {row.receipts === 1 ? 'receipt' : 'receipts'} · {row.basis === 'bachs_verified' ? 'Verified by Bachs' : 'Staff recorded'}
            </p>
          </div>
        ))}
      </div>
      <p className='text-sm text-muted-foreground'>
        Gross receipts include deposits and balance payments collected during the selected dates, even if a sale
        later closed. Refunds and returns have not been deducted.
      </p>
    </section>
  )
}

function MovementRow({ row }: { row: Entry }) {
  const change = row.stock_after - row.stock_before
  const code = row.reason_code && reasons[row.reason_code]
  const weight = row.weight_grams && Number(row.weight_grams)
  const range = row.max_weight_grams ? `–${row.max_weight_grams}` : ''
  const selection = row.karat && weight ? `${row.karat.toUpperCase()} · ${weight}${range} g` : row.variant_sku
  const staff = row.actor_name || row.actor_id || (row.kind === 'website' ? 'Verified payment' : 'Staff unavailable')

  return (
    <li className='grid min-w-0 gap-3 p-4 text-sm wrap-anywhere @4xl:grid-cols-4 @4xl:p-5'>
      <div className='flex flex-col gap-1'>
        <h3 className='font-medium'>{row.product_name || 'Removed product'}</h3>
        <span className='text-muted-foreground'>{row.sku || row.product_id}</span>
        {selection && <span>{selection}</span>}
      </div>
      <div className='flex flex-col gap-1'>
        <span className='font-medium'>{kinds[row.kind]}</span>
        <span className='tabular-nums'>
          {row.stock_before} → {row.stock_after} {change === 0 ? '(unchanged)' : `(${change > 0 ? '+' : ''}${change})`}
        </span>
        {row.receipt && <span>{formatServerMoney(row.amount)} · {row.receipt}</span>}
      </div>
      <div className='flex flex-col gap-1'>
        {code && <span className='font-medium'>{code}</span>}
        {row.reason !== code && <span>{row.reason}</span>}
        {row.sale_id && (
          <Link className='text-primary underline underline-offset-4' href={`/admin/inventory/sales/${row.sale_id}`}>
            View sale {row.sale_reference}
          </Link>
        )}
        {row.order_id && <span>Order {row.order_id}</span>}
      </div>
      <div className='flex flex-col gap-1'>
        <time dateTime={row.created_at}>{wat(row.created_at)}</time>
        <span className='text-muted-foreground'>{staff}</span>
        <details>
          <summary className='cursor-pointer text-primary hover:underline'>Record IDs</summary>
          <div className='grid gap-1 py-2 text-xs'>
            <span>Movement {row.id}</span>
            <span>Product {row.product_id}</span>
            {row.actor_id && <span>Staff {row.actor_id}</span>}
            {row.gold_option_id && <span>Option {row.gold_option_id}</span>}
            {row.variant_id && <span>Variant {row.variant_id}</span>}
          </div>
        </details>
      </div>
    </li>
  )
}

type Props = { data: MovementPage; busy: boolean; onPage: (page: number) => void }

export function MovementResults({ data, busy, onPage }: Props) {
  const net = data.pieces_in - data.pieces_out
  return (
    <section aria-label='Stock movements' className='grid min-w-0 gap-4' aria-busy={busy}>
      <dl className='grid gap-3 @2xl:grid-cols-3'>
        <CustomerMetric label='Pieces in' icon={ArrowDownLeft} value={data.pieces_in.toLocaleString('en-NG')} />
        <CustomerMetric label='Pieces out' icon={ArrowUpRight} value={data.pieces_out.toLocaleString('en-NG')} />
        <CustomerMetric label='Net change' icon={ArrowLeftRight} value={net.toLocaleString('en-NG', { signDisplay: 'exceptZero' })} />
      </dl>
      <p role='status' className='text-sm text-muted-foreground'>
        {data.total} matching {data.total === 1 ? 'entry' : 'entries'} · Product counts include opening stock.
        Payment holds do not change physical counts.
      </p>
      {data.items.length ? (
        <ol className='divide-y rounded-xl border bg-card'>
          {data.items.map(row => <MovementRow key={row.id} row={row} />)}
        </ol>
      ) : (
        <div className='grid justify-items-center gap-3 rounded-xl border p-6 text-sm'>
          {data.total ? 'This page is empty.' : 'No stock movements match this view.'}
          {data.page > 1 && <Button variant='outline' onClick={() => onPage(1)}>Go to first page</Button>}
        </div>
      )}
      {data.total > data.page_size && (
        <AdminRecordPagination
          label='Movement pages'
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          disabled={busy}
          onPageChange={onPage}
        />
      )}
    </section>
  )
}
