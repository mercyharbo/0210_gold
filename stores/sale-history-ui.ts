import { create } from 'zustand'
import type { SaleFilters } from '@/types/admin-sales'

type HistoryUi = {
  filters: SaleFilters
  page: number
  selectedId: string | null
  setFilters: (changes: Partial<SaleFilters>) => void
  setPage: (page: number) => void
  selectSale: (selectedId: string | null) => void
  reset: () => void
}

const defaults: SaleFilters = {
  q: '', date_from: '', date_to: '', channel: '', status: '', outstanding_only: false,
}

export const useSaleHistoryUi = create<HistoryUi>((set) => ({
  filters: defaults,
  page: 1,
  selectedId: null,
  setFilters: changes => set(state => {
    const filters = { ...state.filters, ...changes }
    if (changes.outstanding_only && filters.status !== 'deposit') filters.status = ''
    if (changes.status && changes.status !== 'deposit') filters.outstanding_only = false

    return { filters, page: 1, selectedId: null }
  }),
  setPage: page => set({ page, selectedId: null }),
  selectSale: selectedId => set({ selectedId }),
  reset: () => set({ filters: defaults, page: 1, selectedId: null }),
}))
