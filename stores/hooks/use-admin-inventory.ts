import { useShallow } from 'zustand/react/shallow'
import { useAdminInventoryUi } from '@/stores/admin-inventory-ui'

export function useStoreAdminInventory() {
  return useAdminInventoryUi(useShallow((state) => ({
    filters: state.filters,
    page: state.page,
    setPage: state.setPage,
    setFilters: state.setFilters,
    reset: state.reset,
  })))
}
