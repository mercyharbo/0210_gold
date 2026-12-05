import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminCustomer } from '@/types/admin-customers'

export function CustomerSummary({ customer }: { customer: AdminCustomer }) {
  return (
    <dl className='grid grid-cols-3 gap-3'>
      {[
        ['Orders', customer.order_count], ['Paid orders', customer.paid_order_count],
        ['Paid total', formatServerMoney(customer.paid_total)],
      ].map(([label, value]) => (
        <div key={label} className='flex min-w-0 flex-col gap-2'>
          <dt className='text-xs text-muted-foreground'>{label}</dt>
          <dd className='text-sm font-semibold tabular-nums wrap-anywhere'>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
