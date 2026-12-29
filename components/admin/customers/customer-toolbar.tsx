import { AdminFilterSheet } from '@/components/admin/admin-filter-sheet'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useStoreAdminCustomers } from '@/stores/hooks/use-admin-customers'
import { columns } from './customer-table'

const buyers = [
  ['all', 'All customers'],
  ['unpaid', 'No purchases'],
  ['paying', 'Paying customers'],
  ['once', 'One purchase'],
  ['repeat', 'Repeat buyers'],
] as const

type FilterProps<T extends string> = {
  id: string
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onSelect: (value: T) => void
}

function CustomerFilter<T extends string>({ id, label, value, options, onSelect }: FilterProps<T>) {
  function choose(key: string) {
    const selected = options.find(([option]) => option === key)
    if (selected) {
      onSelect(selected[0])
    }
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select value={value} onValueChange={choose}>
        <SelectTrigger id={id} size='md' className='h-10 w-full'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([key, title]) => (
            <SelectItem key={key} value={key}>{title}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

export function CustomerToolbar() {
  const { buyer, setBuyer, search, setSearch, sort, direction, setSort, resetFilters } = useStoreAdminCustomers()
  const activeCount = Number(buyer !== 'all') + Number(sort !== 'joined' || direction !== 'desc')

  return (
    <AdminFilterSheet
      title='Filter customers'
      search={search}
      searchLabel='Search customers by name, email or phone'
      searchMaxLength={200}
      placeholder='Search name, email or phone'
      onSearch={setSearch}
      activeCount={activeCount}
      onReset={resetFilters}
    >
      <CustomerFilter
        id='customer-buyer'
        label='Purchase history'
        value={buyer}
        options={buyers}
        onSelect={setBuyer}
      />
      <CustomerFilter
        id='customer-sort'
        label='Sort by'
        value={sort}
        options={columns}
        onSelect={field => setSort(field, field === 'name' ? 'asc' : 'desc')}
      />
      <CustomerFilter
        id='customer-direction'
        label='Direction'
        value={direction}
        options={[['asc', 'Ascending'], ['desc', 'Descending']] as const}
        onSelect={value => setSort(sort, value)}
      />
    </AdminFilterSheet>
  )
}
