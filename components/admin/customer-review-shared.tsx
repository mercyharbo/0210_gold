'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

export function CustomerInitials({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('')

  return (
    <Avatar className='size-11 shrink-0'>
      <AvatarFallback className='bg-primary/10 text-sm font-medium text-primary'>{initials || '?'}</AvatarFallback>
    </Avatar>
  )
}

export function AdminRecordPagination({ label, page, pageSize, total, disabled = false, onPageChange }: {
  label: string; page: number; pageSize: number; total: number; disabled?: boolean; onPageChange: (page: number) => void
}) {
  return (
    <nav aria-label={label} className='flex flex-wrap items-center justify-between gap-4 text-sm'>
      <p>{total.toLocaleString('en-NG')} {total === 1 ? 'record' : 'records'} · Page {page} of {Math.max(1, Math.ceil(total / pageSize))}</p>
      <div className='flex gap-2'>
        <Button variant='outline' onClick={() => onPageChange(page - 1)} disabled={disabled || page <= 1}>
          <ArrowLeft aria-hidden='true' /> Previous
        </Button>
        <Button variant='outline' onClick={() => onPageChange(page + 1)} disabled={disabled || page * pageSize >= total}>
          Next <ArrowRight aria-hidden='true' />
        </Button>
      </div>
    </nav>
  )
}
