import { create } from 'zustand'

type CustomerUi = {
  search: string
  page: number
  orderPage: number
  setSearch: (search: string) => void
  setPage: (page: number) => void
  setOrderPage: (orderPage: number) => void
  reset: () => void
}
const defaults = { search: '', page: 1, orderPage: 1 }

export const useAdminCustomersUi = create<CustomerUi>((set) => ({
  ...defaults,
  setSearch: (search) => set({ search, page: 1 }),
  setPage: (page) => set({ page }),
  setOrderPage: (orderPage) => set({ orderPage }),
  reset: () => set(defaults),
}))
