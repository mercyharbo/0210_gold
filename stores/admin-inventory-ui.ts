import { create } from 'zustand'
import { inventoryStates } from '@/lib/admin/inventory'
import type { InventoryFilters } from '@/types/admin-inventory'

type InventoryUi = {
  filters: InventoryFilters
  page: number
  setFilters: (changes: Partial<InventoryFilters>) => void
  setPage: (page: number) => void
  reset: () => void
}

const defaults: InventoryFilters = { q: '', category: '', availability_mode: '', availability: '' }

export const useAdminInventoryUi = create<InventoryUi>((set) => ({
  filters: defaults,
  page: 1,
  setFilters: (changes) => set((state) => {
    const filters = { ...state.filters, ...changes }
    const { availability, availability_mode } = filters

    if (availability && availability_mode && inventoryStates[availability].source !== availability_mode) {
      filters.availability = ''
    }

    return { filters, page: 1 }
  }),
  setPage: (page) => set({ page }),
  reset: () => set({ filters: defaults, page: 1 }),
}))
