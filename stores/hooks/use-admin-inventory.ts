import { useShallow } from 'zustand/react/shallow'
import { useAdminInventoryUi } from '@/stores/admin-inventory-ui'

export function useStoreAdminInventory() {
  return useAdminInventoryUi(useShallow((state) => ({
    adjustmentId: state.adjustmentId,
    selectAdjustment: state.selectAdjustment,
    filters: state.filters,
    page: state.page,
    setPage: state.setPage,
    setFilters: state.setFilters,
    reset: state.reset,
  })))
}
