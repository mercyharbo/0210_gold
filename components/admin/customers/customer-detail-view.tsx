import { useState } from 'react'
import { Check, Copy, Mail, Phone } from 'lucide-react'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { formatOrderDate } from '@/lib/commerce/account-orders'
import type { AdminCustomer } from '@/types/admin-customers'
import { CustomerInitials } from '../customer-review-shared'
import { CustomerSummary } from './customer-summary'
import { CustomersLoading } from './customers-loading'

type Props = {
  customer?: AdminCustomer
  isLoading?: boolean
  error?: string
  onRetry?: () => void
}

function CustomerIdentity({ profile }: { profile: AdminCustomer['profile'] }) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const name = profile.name.trim() || 'Name unavailable'

  async function copyId() {
    try {
      await navigator.clipboard.writeText(profile.id)
      setCopyState('copied')
    } catch {
      setCopyState('manual')
    }
  }

  return (
    <header className='flex min-w-0 flex-col gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex min-w-0 items-center gap-4'>
          <span aria-hidden='true' className='shrink-0 [&>*]:size-14'>
            <CustomerInitials name={profile.name} />
          </span>
          <div className='flex min-w-0 flex-col gap-1'>
            <h1 className='text-2xl font-semibold wrap-anywhere @xl:text-3xl'>{name}</h1>
            <p className='text-sm text-foreground/75'>
              Customer since <time dateTime={profile.created_at}>{formatOrderDate(profile.created_at)}</time>
            </p>
          </div>
        </div>
        <Button
          title={profile.id}
          variant='outline'
          className='h-11'
          onClick={copyId}
          onBlur={() => {
            if (copyState === 'copied') {
              setCopyState('idle')
            }
          }}
        >
          {copyState === 'copied' ? <Check aria-hidden='true' /> : <Copy aria-hidden='true' />}
          <span role='status'>{copyState === 'copied' ? 'Customer ID copied' : 'Copy customer ID'}</span>
        </Button>
      </div>
      {copyState === 'manual' && (
        <p role='status' className='text-sm wrap-anywhere'>
          Copy the customer ID manually <span className='font-mono select-all'>{profile.id}</span>
        </p>
      )}
      <address className='flex flex-wrap gap-x-6 text-sm not-italic'>
        <a
          href={`mailto:${encodeURIComponent(profile.email).replace('%40', '@')}`}
          className='flex min-h-11 min-w-0 items-center gap-2 wrap-anywhere hover:underline focus-visible:outline-2'
        >
          <Mail aria-hidden='true' className='size-4 shrink-0' />
          {profile.email}
        </a>
        {profile.phone ? (
          <a
            href={`tel:${profile.phone.replace(/[^+0-9]/g, '')}`}
            className='flex min-h-11 items-center gap-2 wrap-anywhere hover:underline focus-visible:outline-2'
          >
            <Phone aria-hidden='true' className='size-4 shrink-0' />
            {profile.phone}
          </a>
        ) : (
          <span className='flex min-h-11 items-center gap-2 text-foreground/75'>
            <Phone aria-hidden='true' className='size-4' /> No phone number
          </span>
        )}
      </address>
    </header>
  )
}

export function CustomerDetailView({ customer, isLoading, error, onRetry }: Props) {
  if (!customer && isLoading) {
    return <CustomersLoading detail contentOnly />
  }

  return (
    <div className='flex min-w-0 flex-col gap-4'>
      {!customer && <h1 className='text-xl font-semibold'>Customer details</h1>}
      {error && customer && <p className='text-sm'>These details may be out of date.</p>}
      <ApiFeedback error message={error} onRetry={onRetry} />
      {customer && (
        <>
          <CustomerIdentity key={customer.profile.id} profile={customer.profile} />
          <CustomerSummary customer={customer} />
        </>
      )}
    </div>
  )
}
