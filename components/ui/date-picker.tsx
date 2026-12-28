'use client'

import { useState, type Ref } from 'react'
import { format, isValid, parseISO } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

type Props = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  ref?: Ref<HTMLButtonElement>
  onBlur?: () => void
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function DatePicker({
  id, label, value, onChange, ref, onBlur, disabled, invalid, describedBy, open, onOpenChange,
}: Props) {
  const [localOpen, setLocalOpen] = useState(false)
  const setOpen = onOpenChange ?? setLocalOpen
  const parsed = parseISO(value)
  const selected = isValid(parsed) ? parsed : undefined
  const display = selected ? format(selected, 'd MMM yyyy') : 'Select date'

  function select(date?: Date) {
    onChange(date ? format(date, 'yyyy-MM-dd') : '')
    setOpen(false)
  }

  return (
    <Popover open={open ?? localOpen} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          ref={ref}
          id={id}
          type='button'
          variant='outline'
          disabled={disabled}
          onBlur={onBlur}
          className='h-10 w-full min-w-0 justify-start rounded-md font-normal'
          aria-label={`${label}, ${display}`}
          aria-invalid={invalid}
          aria-describedby={describedBy}
        >
          <CalendarIcon aria-hidden='true' data-icon='inline-start' />
          {display}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='start'
        aria-label={label}
        collisionPadding={8}
        className='w-auto max-w-full max-h-(--radix-popover-content-available-height) overflow-y-auto p-0'
      >
        <Calendar
          mode='single'
          selected={selected}
          defaultMonth={selected}
          onSelect={select}
          autoFocus
        />
        <div className='border-t border-border p-2'>
          <Button type='button' variant='ghost' className='w-full rounded-md' disabled={!selected} onClick={() => select()}>
            Clear date
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
