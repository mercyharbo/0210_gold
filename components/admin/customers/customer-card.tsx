'use client'

import Link from 'next/link'
import { ArrowUpRight, Copy } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { AdminCustomer } from '@/types/admin-customers'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import { CustomerInitials } from '../customer-review-shared'
import { CustomerSummary } from './customer-summary'

export function CustomerCard({ customer }: { customer: AdminCustomer }) {
  const { profile } = customer
  const [copyMessage, setCopyMessage] = useState('')

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(profile.id)
      setCopyMessage('Reference copied.')
    } catch {
      setCopyMessage('Could not copy. Select the reference below to copy it manually.')
    }
  }

  return (
    <article className='flex min-w-0 flex-col gap-6 rounded-xl border border-border p-5'>
      <div className='flex items-start gap-3'>
        <CustomerInitials name={profile.name} />
        <div className='flex min-w-0 flex-1 flex-col gap-1'>
          <h2 className='text-base font-semibold wrap-anywhere'>{profile.name || 'Name unavailable'}</h2>
          <p className='text-sm wrap-anywhere'>{profile.email}</p>
          <p className='text-xs text-muted-foreground wrap-anywhere'>{profile.id}</p>
        </div>
        <Button variant='ghost' size='icon' aria-label={`Copy reference for ${profile.name}`} onClick={copyReference}>
          <Copy aria-hidden='true' />
        </Button>
      </div>
      <CustomerSummary customer={customer} />
      <div className='flex items-center justify-between gap-3 border-t border-border pt-4'>
        <p className='text-xs text-muted-foreground'>Joined {formatOrderDate(profile.created_at)}</p>
        <Button asChild variant='ghost' size='sm'>
          <Link href={`/admin/customers/${encodeURIComponent(profile.id)}`}>
            View customer <ArrowUpRight aria-hidden='true' />
          </Link>
        </Button>
      </div>
      {copyMessage && <p role='status' className='text-xs'>{copyMessage}</p>}
    </article>
  )
}
