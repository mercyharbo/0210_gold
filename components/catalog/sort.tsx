'use client'

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { catalogSortOptions } from '@/lib/catalog/browse-query'

export function CatalogSort({ value, disabled, onValueChange }: {
  value: string
  disabled: boolean
  onValueChange: (value: string) => void
}) {
  return (
    <Select value={value} disabled={disabled} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label='Sort products'
        size='md'
        className='max-w-full gap-2 rounded-none border-0 px-0 text-base font-medium shadow-none'
      >
        <SelectValue />
      </SelectTrigger>

      <SelectContent>
        <SelectGroup>
          {catalogSortOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
