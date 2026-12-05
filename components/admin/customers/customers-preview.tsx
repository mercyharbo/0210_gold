'use client'

import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { demoCustomers } from '@/lib/admin/customer-review-demo'
import { demoPage } from '@/lib/admin/demo-pagination'
import { useStoreAdminCustomers } from '@/stores/hooks/use-admin-customers'
import { AdminDemoNotice } from '../customer-review-shared'
import { CustomersView } from './customers-view'

export function CustomersPreview() {
  const { search, page, setSearch, setPage } = useStoreAdminCustomers()
  const query = search.trim().toLocaleLowerCase()
  const customers = demoCustomers.filter(({ profile }) =>
    [profile.name, profile.email, profile.phone].some((value) => value?.toLocaleLowerCase().includes(query)))

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <AdminPageHeader title='Customers' description='Customer profiles and their account purchases.' />
      <AdminDemoNotice />
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <label className='relative w-full sm:max-w-sm'>
          <span className='sr-only'>Search customers by name, email or phone</span>
          <Search aria-hidden='true' className='absolute top-3 left-3 size-4 text-muted-foreground' />
          <Input className='h-10 pl-10' placeholder='Search customers' maxLength={200} value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <p className='text-sm'>{customers.length} customers in this preview</p>
      </div>
      <CustomersView data={demoPage(customers, page, 6)} onPageChange={setPage} />
    </div>
  )
}
