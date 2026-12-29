import { Banknote, ReceiptText, ShoppingBag } from 'lucide-react'
import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminCustomer } from '@/types/admin-customers'
import { CustomerMetric } from './customer-metric'

export function CustomerSummary({ customer }: { customer: AdminCustomer }) {
  return (
    <section aria-label='Account purchases' className='flex flex-col gap-3'>
      <dl className='grid grid-cols-2 gap-4 @3xl:grid-cols-3'>
        <CustomerMetric
          label='Purchase total'
          value={formatServerMoney(customer.purchase_total)}
          icon={Banknote}
          className='col-span-2 @3xl:col-span-1'
        />
        <CustomerMetric
          label='Orders'
          value={customer.order_count.toLocaleString('en-NG')}
          icon={ShoppingBag}
        />
        <CustomerMetric
          label='Purchases'
          value={customer.purchase_count.toLocaleString('en-NG')}
          icon={ReceiptText}
        />
      </dl>
      <div className='flex flex-col gap-1 text-sm text-muted-foreground'>
        <p>Purchases include delivery and exclude guest, pending and declined orders.</p>
        {customer.paid_order_count !== customer.purchase_count && (
          <p>
            Gross payments total {formatServerMoney(customer.paid_total)}
            {' '}across {customer.paid_order_count} paid {customer.paid_order_count === 1 ? 'order' : 'orders'}.
          </p>
        )}
      </div>
    </section>
  )
}
