import { create } from 'zustand'
import type { MovementFilters, Period } from '@/lib/admin/inventory-history'

type HistoryUi = {
  reports: boolean
  page: number
  filters: MovementFilters
  period: Period | null
  setReports: (reports: boolean) => void
  setPage: (page: number) => void
  setFilters: (changes: Partial<MovementFilters>) => void
  setPeriod: (period: Period | null) => void
  reset: () => void
}

export const emptyFilters: MovementFilters = { q: '', kind: '', date_from: '', date_to: '' }
const defaults = { reports: false, page: 1, filters: emptyFilters, period: null }

export const useInventoryHistoryUi = create<HistoryUi>(set => ({
  ...defaults,
  setReports: reports => set({ reports }),
  setPage: page => set({ page }),
  setFilters: changes => set(state => ({ filters: { ...state.filters, ...changes }, page: 1 })),
  setPeriod: period => set({ period }),
  reset: () => set(defaults),
}))
