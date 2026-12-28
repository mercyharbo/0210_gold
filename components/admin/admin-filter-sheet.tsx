'use client'

import type { ReactNode } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger,
} from '@/components/ui/sheet'

type Props = {
  title: string
  search?: string
  searchLabel?: string
  searchMaxLength?: number
  placeholder?: string
  onSearch?: (value: string) => void
  activeCount: number
  onReset: () => void
  onDismiss?: () => void
  invalid?: boolean
  children: ReactNode
}

export function AdminFilterSheet({
  title, search, searchLabel, searchMaxLength = 100, placeholder, onSearch, activeCount, onReset, onDismiss, invalid, children,
}: Props) {
  return (
    <div className='flex min-w-0 items-center justify-between gap-2 sm:gap-3'>
      {onSearch && (
        <div className='relative min-w-0 flex-1 sm:max-w-sm'>
          <Search aria-hidden='true' className='pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground' />
          <Input
            type='search'
            className='h-10 bg-background pl-9'
            aria-label={searchLabel}
            placeholder={placeholder}
            maxLength={searchMaxLength}
            value={search}
            onChange={event => onSearch(event.target.value)}
          />
        </div>
      )}
      <Sheet onOpenChange={open => { if (!open) onDismiss?.() }}>
        <SheetTrigger asChild>
          <Button type='button' variant='outline' className='h-10 shrink-0'>
            <SlidersHorizontal aria-hidden='true' />
            Filters{activeCount > 0 && ` (${activeCount})`}
          </Button>
        </SheetTrigger>
        <SheetContent
          side='right'
          className='gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md motion-reduce:animate-none motion-reduce:transition-none'
          overlayClassName='motion-reduce:animate-none'
        >
          <SheetHeader className='gap-2 border-b p-5 sm:p-6'>
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription>Results update automatically as you change filters.</SheetDescription>
          </SheetHeader>
          <div className='flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5 sm:p-6'>
            {children}
          </div>
          <SheetFooter className='border-t p-5 sm:p-6'>
            <Button
              type='button'
              variant='outline'
              className='h-10'
              disabled={!activeCount && !invalid}
              onClick={onReset}
            >
              Reset filters
            </Button>
            <SheetClose asChild>
              <Button type='button' className='h-10' disabled={invalid}>Done</Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
