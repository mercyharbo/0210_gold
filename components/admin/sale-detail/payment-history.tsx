import { AdminRecordPagination } from '@/components/admin/customer-review-shared'
import { formatServerMoney } from '@/lib/commerce/money'
import { wat } from '@/lib/pricing/gold-pricing'
import type { SaleDetail } from '@/lib/validations/sale-detail'

type Props = {
  payments: SaleDetail['payments']
  busy: boolean
  onPageChange: (page: number) => void
}

export function PaymentHistory({ payments, busy, onPageChange }: Props) {
  return (
    <section className='grid min-w-0 gap-4 rounded-xl border p-4 sm:p-5' aria-busy={busy}>
      <h2 className='font-medium'>Payment history</h2>
      {!payments.items.length && <p className='text-sm text-muted-foreground'>No receipts recorded.</p>}
      <ol className='divide-y text-sm'>
        {payments.items.map(payment => (
          <li key={payment.id} className='flex flex-wrap justify-between gap-2 py-4 wrap-anywhere first:pt-0 last:pb-0'>
            <div className='grid min-w-0 gap-1'>
              <h3 className='font-medium'>{payment.kind === 'sale' ? 'Initial payment' : 'Balance payment'}</h3>
              <p>Receipt · {payment.receipt}</p>
              <p className='text-muted-foreground'>
                <time dateTime={payment.created_at}>{wat(payment.created_at)}</time>
                {' · '}{payment.actor_name || payment.actor_id || 'Staff member unavailable'}
              </p>
            </div>
            <span className='font-medium tabular-nums'>{formatServerMoney(payment.amount)}</span>
          </li>
        ))}
      </ol>
      {payments.total > payments.page_size && (
        <AdminRecordPagination
          label='Payment history pages'
          page={payments.page}
          pageSize={payments.page_size}
          total={payments.total}
          disabled={busy}
          onPageChange={onPageChange}
        />
      )}
    </section>
  )
}

export function ClosureRecord({ closure }: Pick<SaleDetail, 'closure'>) {
  return (
    <section className='grid gap-3 rounded-xl border p-5 text-sm wrap-anywhere'>
      <h2 className='text-base font-medium'>Sale closed</h2>
      {closure && (
        <>
          <p>{closure.reason}</p>
          <p>Owned pieces restored · {closure.restored_quantity}</p>
          <p className='text-muted-foreground'>
            <time dateTime={closure.created_at}>{wat(closure.created_at)}</time>
            {' · '}{closure.actor_name || closure.actor_id || 'Staff member unavailable'}
          </p>
        </>
      )}
      <p>This sale is excluded from active totals. Its receipts show prior payments. Verify any refund separately.</p>
    </section>
  )
}
