import { useShallow } from 'zustand/react/shallow'
import { usePricingHistoryUi } from '../pricing-history-ui'

export function useStorePricingHistory() {
  return usePricingHistoryUi(useShallow(({
    page, filters, selectedId, filtering, select, setFiltering, setPage, apply, reset,
  }) => ({
    page, filters, selectedId, filtering, select, setFiltering, setPage, apply, reset,
  })))
}
