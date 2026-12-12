'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { useAdminCustomer, useAdminOrders } from '@/hooks/use-admin-endpoint'
import { customerOrdersQuery } from '@/lib/admin/customer-review-query'
import { useStoreAdminCustomers } from '@/stores/hooks/use-admin-customers'
import { CustomerDetailView } from './customer-detail-view'
import { CustomerOrders } from './customer-orders'

export function AdminCustomerDetail({ customerId }: { customerId: string }) {
  const { orderPage, setOrderPage } = useStoreAdminCustomers()
  const customerRead = useAdminCustomer(customerId || null)

  // 401/403 hide private records; 404 also covers administrator profiles, so nothing is shown.
  const unavailable = Boolean(customerRead.error && [401, 403, 404].includes(customerRead.error.status))
  const customer = unavailable ? undefined : customerRead.data?.data
  const ordersRead = useAdminOrders(
    customer ? customerOrdersQuery(customer.profile.id, orderPage) : null,
    { keepPreviousData: false },
  )
  const ordersRestricted = ordersRead.error?.status === 401 || ordersRead.error?.status === 403
  const accessLost = customer && ordersRestricted

  // The next customer starts on the first page of their own history.
  useEffect(() => () => setOrderPage(1), [customerId, setOrderPage])

  function retryCustomer() {
    void customerRead.mutate().catch(() => undefined)
  }

  function retryOrders() {
    void ordersRead.mutate().catch(() => undefined)
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6'>
      <Button asChild variant='ghost' className='h-11 w-fit'>
        <Link href='/admin/customers'><ArrowLeft aria-hidden='true' /> Back to customers</Link>
      </Button>

      <CustomerDetailView
        customer={accessLost ? undefined : customer}
        isLoading={customerRead.isLoading}
        error={accessLost ? ordersRead.error?.message : customerRead.error?.message}
        onRetry={accessLost ? retryOrders : customerRead.error?.status === 404 ? undefined : retryCustomer}
      />

      {customer && !accessLost && (
        <CustomerOrders
          data={ordersRead.data?.data}
          isLoading={ordersRead.isLoading}
          busy={ordersRead.isValidating}
          error={ordersRead.error?.message}
          onRetry={retryOrders}
          onPageChange={setOrderPage}
        />
      )}
    </div>
  )
}
