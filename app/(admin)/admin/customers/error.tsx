'use client'

import { ApiFeedback } from '@/components/ui/api-feedback'

export default function Error({ unstable_retry }: { unstable_retry: () => void }) {
  return <section className='flex flex-col gap-5'>
    <h1 className='text-xl font-semibold'>Customers</h1>
    <ApiFeedback error message='We could not display the customers page. Please try again.' onRetry={unstable_retry} />
  </section>
}
