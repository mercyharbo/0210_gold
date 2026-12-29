import { useShallow } from 'zustand/react/shallow'
import { useAdminCustomersUi } from '@/stores/admin-customers-ui'

export function useStoreAdminCustomers() {
  return useAdminCustomersUi(useShallow((state) => ({
    buyer: state.buyer,
    sort: state.sort,
    direction: state.direction,
    resetFilters: state.resetFilters,
    setBuyer: state.setBuyer,
    setSort: state.setSort,
    search: state.search, page: state.page, orderPage: state.orderPage,
    setSearch: state.setSearch, setPage: state.setPage, setOrderPage: state.setOrderPage, reset: state.reset,
  })))
}
