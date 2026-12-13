import { useShallow } from 'zustand/react/shallow'
import { useAdminUserRolesUi } from '@/stores/admin-user-roles-ui'

export function useStoreAdminUserRoles() {
  return useAdminUserRolesUi(useShallow((state) => ({
    search: state.search,
    role: state.role,
    page: state.page,
    setSearch: state.setSearch,
    setRole: state.setRole,
    setPage: state.setPage,
    reset: state.reset,
  })))
}
