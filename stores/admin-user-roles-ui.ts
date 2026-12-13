import { create } from 'zustand'

import type { RoleFilter } from '@/types/admin-user-roles'

type UserRolesUi = {
  search: string
  role: RoleFilter
  page: number
  setSearch: (search: string) => void
  setRole: (role: RoleFilter) => void
  setPage: (page: number) => void
  reset: () => void
}

const defaults = { search: '', role: 'all', page: 1 } as const

export const useAdminUserRolesUi = create<UserRolesUi>((set) => ({
  ...defaults,
  setSearch: (search) => set({ search, page: 1 }),
  setRole: (role) => set({ role, page: 1 }),
  setPage: (page) => set({ page }),
  reset: () => set(defaults),
}))
