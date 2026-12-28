import { AdminFilterSheet } from '@/components/admin/admin-filter-sheet'
import { Filter, type FilterProps } from '@/components/admin/inventory-filter'
import { inventoryStates } from '@/lib/admin/inventory'
import { useStoreAdminInventory } from '@/stores/hooks/use-admin-inventory'
import type { InventoryItem, InventoryPage } from '@/types/admin-inventory'

const sources = [
  { key: 'owned_stock', label: 'Owned stock' },
  { key: 'supplier', label: 'Supplier-backed' },
] satisfies FilterProps<InventoryItem['availability_mode']>['choices']

const statuses = Object.keys(inventoryStates) as InventoryItem['availability'][]

export function InventoryToolbar({ categories }: { categories: InventoryPage['categories'] }) {
  const { filters, setFilters } = useStoreAdminInventory()
  const choices = statuses
    .filter((key) => !filters.availability_mode || inventoryStates[key].source === filters.availability_mode)
    .map((key) => {
      const { source, label } = inventoryStates[key]
      return { key, label: source === 'supplier' ? `Supplier · ${label}` : label }
    })

  const activeCount = [filters.category, filters.availability_mode, filters.availability].filter(Boolean).length

  return (
    <AdminFilterSheet
      title='Filter inventory'
      search={filters.q}
      searchLabel='Search inventory by product name, SKU or variant SKU'
      placeholder='Search by name or SKU'
      onSearch={q => setFilters({ q })}
      activeCount={activeCount}
      onReset={() => setFilters({ category: '', availability_mode: '', availability: '' })}
    >
      <Filter
        label='Category'
        all='All categories'
        value={filters.category}
        choices={categories.map(({ name, slug }) => ({ key: slug, label: name }))}
        onChange={(category) => setFilters({ category })}
      />
      <Filter
        label='Source'
        all='All sources'
        value={filters.availability_mode}
        choices={sources}
        onChange={(availability_mode) => setFilters({ availability_mode })}
      />
      <Filter
        label='Availability'
        all='All statuses'
        value={filters.availability}
        choices={choices}
        onChange={(availability) => setFilters({ availability })}
      />
    </AdminFilterSheet>
  )
}
