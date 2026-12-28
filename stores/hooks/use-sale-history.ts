import { useShallow } from 'zustand/react/shallow'
import { useSaleHistoryUi } from '@/stores/sale-history-ui'

export function useSaleFilters() {
  return useSaleHistoryUi(useShallow(state => ({
    filters: state.filters,
    setFilters: state.setFilters,
    reset: state.reset,
  })))
}

export function useSalePage() {
  return useSaleHistoryUi(useShallow(state => ({
    page: state.page,
    setPage: state.setPage,
  })))
}

export function useSaleSelection() {
  return useSaleHistoryUi(useShallow(state => ({
    selectedId: state.selectedId,
    selectSale: state.selectSale,
  })))
}
