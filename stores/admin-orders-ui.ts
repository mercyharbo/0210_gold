import { create } from 'zustand'
import type { AdminOrderQuery } from '@/types/admin-orders'

export type AdminOrderFilters = {
  search: string
  status: NonNullable<AdminOrderQuery['status']> | ''
  fulfilment_status: NonNullable<AdminOrderQuery['fulfilment_status']> | ''
  checkout_type: NonNullable<AdminOrderQuery['checkout_type']> | ''
  date_from: string
  date_to: string
  sort: NonNullable<AdminOrderQuery['sort']>
  page: number
}

export const initialOrderFilters: AdminOrderFilters = {
  search: '', status: '', fulfilment_status: '', checkout_type: '',
  date_from: '', date_to: '', sort: 'newest', page: 1,
}

type FilterName = Exclude<keyof AdminOrderFilters, 'page'>

export const useAdminOrdersUi = create<AdminOrderFilters & {
  openDatePicker: 'date_from' | 'date_to' | null
  setOpenDatePicker: (name: 'date_from' | 'date_to' | null) => void
  setFilter: <Name extends FilterName>(name: Name, value: AdminOrderFilters[Name]) => void
  setPage: (page: number) => void
  reset: () => void
}>((set) => ({
  ...initialOrderFilters,
  openDatePicker: null,
  setOpenDatePicker: (openDatePicker) => set({ openDatePicker }),
  setFilter: (name, value) => set({ [name]: value, page: 1 }),
  setPage: (page) => set({ page: Math.max(1, page) }),
  reset: () => set({ ...initialOrderFilters, openDatePicker: null }),
}))
