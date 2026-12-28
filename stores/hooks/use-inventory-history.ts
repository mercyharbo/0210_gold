import { useShallow } from 'zustand/react/shallow'
import { useInventoryHistoryUi } from '@/stores/inventory-history-ui'

export function useInventoryHistory() {
  return useInventoryHistoryUi(useShallow(state => ({
    reports: state.reports,
    setReports: state.setReports,
    page: state.page,
    setPage: state.setPage,
    filters: state.filters,
    setFilters: state.setFilters,
    period: state.period,
    setPeriod: state.setPeriod,
  })))
}
