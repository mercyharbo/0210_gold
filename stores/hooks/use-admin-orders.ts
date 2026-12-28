import { useShallow } from 'zustand/react/shallow'
import { useAdminOrdersUi } from '@/stores/admin-orders-ui'

export function useStoreAdminOrders() {
  const filters = useAdminOrdersUi(useShallow((state) => ({
    search: state.search, status: state.status, fulfilment_status: state.fulfilment_status,
    acceptance_status: state.acceptance_status,
    procurement_status: state.procurement_status,
    refund_status: state.refund_status,
    checkout_type: state.checkout_type, date_from: state.date_from, date_to: state.date_to,
    sort: state.sort, page: state.page,
  })))
  const actions = useAdminOrdersUi(useShallow((state) => ({
    setFilter: state.setFilter, setPage: state.setPage, resetFilters: state.resetFilters, reset: state.reset,
  })))

  return { filters, ...actions }
}

export function useStoreOrderDatePicker() {
  return useAdminOrdersUi(useShallow((state) => ({
    openDatePicker: state.openDatePicker, setOpenDatePicker: state.setOpenDatePicker,
  })))
}
