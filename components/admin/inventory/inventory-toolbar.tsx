import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { inventoryStates } from '@/lib/admin/inventory'
import { useStoreAdminInventory } from '@/stores/hooks/use-admin-inventory'
import type { InventoryItem, InventoryPage } from '@/types/admin-inventory'

type FilterProps<T extends string> = {
  label: string
  all: string
  value: T | ''
  choices: { key: T; label: string }[]
  onChange: (value: T | '') => void
}

function Filter<T extends string>({ label, all, value, choices, onChange }: FilterProps<T>) {
  const selected = choices.find((choice) => choice.key === value)

  return (
    <Select
      value={value || '*'}
      onValueChange={(key) => onChange(choices.find((choice) => choice.key === key)?.key ?? '')}
    >
      <SelectTrigger size='md' aria-label={label} className='w-full min-w-0'>
        <SelectValue>{selected?.label ?? (value || all)}</SelectValue>
      </SelectTrigger>
      <SelectContent position='popper'>
        <SelectItem value='*'>{all}</SelectItem>
        {choices.map((choice) => (
          <SelectItem key={choice.key} value={choice.key}>{choice.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const sources = [
  { key: 'owned_stock', label: 'Owned stock' },
  { key: 'supplier', label: 'Supplier-backed' },
] satisfies FilterProps<InventoryItem['availability_mode']>['choices']

const statuses = Object.keys(inventoryStates) as InventoryItem['availability'][]

export function InventoryToolbar({ categories }: { categories: InventoryPage['categories'] }) {
  const { filters, setFilters, reset } = useStoreAdminInventory()
  const choices = statuses
    .filter((key) => !filters.availability_mode || inventoryStates[key].source === filters.availability_mode)
    .map((key) => {
      const { source, label } = inventoryStates[key]
      return { key, label: source === 'supplier' ? `Supplier · ${label}` : label }
    })

  return (
    <div className='flex flex-col gap-3 @5xl:flex-row'>
      <div className='relative min-w-0 flex-1'>
        <Search aria-hidden='true' className='absolute top-3 left-3 size-4 text-muted-foreground' />
        <Input
          type='search'
          aria-label='Search inventory by product name, SKU or variant SKU'
          placeholder='Search by name or SKU'
          className='h-10 pl-10'
          maxLength={100}
          value={filters.q}
          onChange={(event) => setFilters({ q: event.target.value })}
        />
      </div>
      <div className='grid min-w-0 gap-3 @2xl:grid-cols-3 @5xl:w-3/5'>
        <Filter
          label='Filter by category'
          all='All categories'
          value={filters.category}
          choices={categories.map(({ name, slug }) => ({ key: slug, label: name }))}
          onChange={(category) => setFilters({ category })}
        />
        <Filter
          label='Filter by source'
          all='All sources'
          value={filters.availability_mode}
          choices={sources}
          onChange={(availability_mode) => setFilters({ availability_mode })}
        />
        <Filter
          label='Filter by availability'
          all='All statuses'
          value={filters.availability}
          choices={choices}
          onChange={(availability) => setFilters({ availability })}
        />
      </div>
      <Button
        type='button'
        variant='outline'
        className='h-10'
        disabled={!Object.values(filters).some(Boolean)}
        onClick={reset}
      >
        Clear filters
      </Button>
    </div>
  )
}
