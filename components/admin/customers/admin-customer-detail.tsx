'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { useAdminAccess, useAdminCustomer, useAdminOrders } from '@/hooks/use-admin-endpoint'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { customerOrdersQuery } from '@/lib/admin/customer-review-query'
import { useStoreAdminCustomers } from '@/stores/hooks/use-admin-customers'
import { CustomerDetailView } from './customer-detail-view'
import { CustomerOrders } from './customer-orders'

export function AdminCustomerDetail({ customerId }: { customerId: string }) {
  const { orderPage, setOrderPage } = useStoreAdminCustomers()
  const accessRead = useAdminAccess()
  const access = accessRead.error ? undefined : accessRead.data?.data
  const canViewProfile = canOpenAdminPage(access, '/admin/customers')
  const canOpenOrder = canOpenAdminPage(access, '/admin/orders')
  const canViewHistory = canOpenOrder || access?.permissions.includes('customers.view_order_history')
  const customerRead = useAdminCustomer(canViewProfile && customerId ? customerId : null)

  // 401/403 hide private records; 404 also covers administrator profiles, so nothing is shown.
  const unavailable = Boolean(customerRead.error && [401, 403, 404].includes(customerRead.error.status))
  const record = customerRead.data?.data
  const mismatch = record && record.profile.id !== customerId
  const customer = canViewProfile && !unavailable && !mismatch ? record : undefined
  const ordersRead = useAdminOrders(
    customer && canViewHistory ? customerOrdersQuery(customer.profile.id, orderPage) : null,
    { keepPreviousData: false },
  )
  const ordersRestricted = ordersRead.error?.status === 401 || ordersRead.error?.status === 403
  const accessLost = customer && canViewHistory && ordersRestricted
  const history = ordersRead.data?.data
  const invalidHistory = history && (history.page !== orderPage || history.items.some(
    order => order.customer_id !== customerId || order.checkout_type !== 'signed_in',
  ))

  // The next customer starts on the first page of their own history.
  useEffect(() => () => setOrderPage(1), [customerId, setOrderPage])

  function retryCustomer() {
    void customerRead.mutate().catch(() => undefined)
  }

  function retryOrders() {
    void ordersRead.mutate().catch(() => undefined)
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6 print:hidden'>
      <Button asChild variant='ghost' className='h-11 w-fit'>
        <Link href='/admin/customers'><ArrowLeft aria-hidden='true' /> Back to customers</Link>
      </Button>

      <CustomerDetailView
        customer={accessLost ? undefined : customer}
        isLoading={customerRead.isLoading}
        error={accessLost ? ordersRead.error?.message : customerRead.error?.message ??
          (mismatch ? 'Customer details could not be verified.' : undefined)}
        onRetry={accessLost ? retryOrders : customerRead.error?.status === 404 ? undefined : retryCustomer}
      />

      {customer && !canViewHistory && (
        <p className='text-sm text-muted-foreground'>Your role does not include order history.</p>
      )}

      {customer && canViewHistory && !accessLost && (
        <CustomerOrders
          data={invalidHistory ? undefined : history}
          canOpenOrder={canOpenOrder}
          isLoading={ordersRead.isLoading}
          busy={ordersRead.isValidating}
          error={ordersRead.error?.message ?? (invalidHistory ? 'Order history could not be verified.' : undefined)}
          onRetry={retryOrders}
          onPageChange={setOrderPage}
        />
      )}
    </div>
  )
}
