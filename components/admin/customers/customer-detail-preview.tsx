'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { demoCustomers, demoCustomerOrders } from '@/lib/admin/customer-review-demo'
import { demoPage } from '@/lib/admin/demo-pagination'
import { useStoreAdminCustomers } from '@/stores/hooks/use-admin-customers'
import { AdminDemoNotice } from '../customer-review-shared'
import { CustomerDetailView } from './customer-detail-view'
import { CustomerOrders } from './customer-orders'

export function CustomerDetailPreview({ customerId }: { customerId: string }) {
  const { orderPage, setOrderPage } = useStoreAdminCustomers()
  const customer = demoCustomers.find(({ profile }) => profile.id === customerId)

  useEffect(() => { setOrderPage(1) }, [customerId, setOrderPage])

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <Button asChild variant='ghost' className='w-fit'><Link href='/admin/customers'><ArrowLeft aria-hidden='true' /> Back to customers</Link></Button>
      <AdminDemoNotice />
      {!customer ? <ApiFeedback message='This reference is not in the demo directory. Live customer lookup is not connected yet.' /> : (
        <>
          <CustomerDetailView customer={customer} />
          <CustomerOrders demo data={demoPage(customer.order_count ? demoCustomerOrders : [], orderPage, 5)} onPageChange={setOrderPage} />
        </>
      )}
    </div>
  )
}
