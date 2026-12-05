'use client'

import { ArrowLeft, ArrowRight, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

export function AdminDemoNotice() {
  return (
    <div role='note' className='flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4 text-sm'>
      <Info aria-hidden='true' className='size-5 shrink-0 text-warning' />
      <div className='flex flex-col gap-1'>
        <p className='font-medium'>Demo data — API integration pending</p>
        <p>These are fictional records for reviewing the layout. No customer data is loaded or changed.</p>
      </div>
    </div>
  )
}

export function CustomerInitials({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('')

  return (
    <Avatar className='size-11 shrink-0'>
      <AvatarFallback className='bg-primary/10 text-sm font-medium text-primary'>{initials || '?'}</AvatarFallback>
    </Avatar>
  )
}

export function AdminRecordPagination({ page, pageSize, total, onPageChange }: {
  page: number; pageSize: number; total: number; onPageChange: (page: number) => void
}) {
  return (
    <div className='flex flex-wrap items-center justify-between gap-4 text-sm'>
      <p>{total} {total === 1 ? 'record' : 'records'} · Page {page} of {Math.max(1, Math.ceil(total / pageSize))}</p>
      <div className='flex gap-2'>
        <Button variant='outline' onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
          <ArrowLeft aria-hidden='true' /> Previous
        </Button>
        <Button variant='outline' onClick={() => onPageChange(page + 1)} disabled={page * pageSize >= total}>
          Next <ArrowRight aria-hidden='true' />
        </Button>
      </div>
    </div>
  )
}
