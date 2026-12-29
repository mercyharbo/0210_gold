import { create } from 'zustand'

import type { CustomerControls } from '@/types/admin-customers'

type CustomerUi = CustomerControls & {
  setBuyer: (buyer: CustomerControls['buyer']) => void
  setSort: (sort: CustomerControls['sort'], direction: CustomerControls['direction']) => void
  search: string
  page: number
  orderPage: number
  setSearch: (search: string) => void
  setPage: (page: number) => void
  setOrderPage: (orderPage: number) => void
  resetFilters: () => void
  reset: () => void
}

const defaults = {
  search: '',
  page: 1,
  orderPage: 1,
  buyer: 'all',
  sort: 'joined',
  direction: 'desc',
} as const

export const useAdminCustomersUi = create<CustomerUi>((set) => ({
  ...defaults,
  setBuyer: (buyer) => set({ buyer, page: 1 }),
  setSort: (sort, direction) => set({ sort, direction, page: 1 }),
  setSearch: (search) => set({ search, page: 1 }),
  setPage: (page) => set({ page }),
  setOrderPage: (orderPage) => set({ orderPage }),
  resetFilters: () => set({ buyer: defaults.buyer, sort: defaults.sort, direction: defaults.direction, page: 1 }),
  reset: () => set(defaults),
}))
