import { create } from 'zustand'
import { emptyFilters, type HistoryFilters } from '@/lib/pricing/history'

type HistoryUi = {
  filters: HistoryFilters
  page: number
  selectedId: string | null
  filtering: boolean
  select: (id: string | null) => void
  setFiltering: (open: boolean) => void
  setPage: (page: number) => void
  apply: (filters: HistoryFilters) => void
  reset: () => void
}

const defaults = { page: 1, filters: emptyFilters, selectedId: null, filtering: false }

export const usePricingHistoryUi = create<HistoryUi>((set) => ({
  ...defaults,
  select: (selectedId) => set({ selectedId }),
  setFiltering: (filtering) => set({ filtering }),
  setPage: (page) => set({ page, selectedId: null }),
  apply: (filters) => set({ ...defaults, filters }),
  reset: () => set(defaults),
}))
