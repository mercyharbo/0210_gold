import { Banknote, ReceiptText, ShoppingBag } from 'lucide-react'
import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminCustomer } from '@/types/admin-customers'
import { CustomerMetric } from './customer-metric'

export function CustomerSummary({ customer }: { customer: AdminCustomer }) {
  return (
    <section aria-label='Account purchases' className='flex flex-col gap-3'>
      <dl className='grid grid-cols-2 gap-4 @3xl:grid-cols-3'>
        <CustomerMetric
          label='Total paid'
          value={formatServerMoney(customer.paid_total)}
          icon={Banknote}
          className='col-span-2 @3xl:col-span-1'
        />
        <CustomerMetric
          label='Orders'
          value={customer.order_count.toLocaleString('en-NG')}
          icon={ShoppingBag}
        />
        <CustomerMetric
          label='Paid orders'
          value={customer.paid_order_count.toLocaleString('en-NG')}
          icon={ReceiptText}
        />
      </dl>
      <p className='text-xs text-foreground/75'>Total paid includes delivery. Guest orders are excluded.</p>
    </section>
  )
}
