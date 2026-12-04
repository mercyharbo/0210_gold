import { useShallow } from 'zustand/react/shallow'
import { useAdminOrderDetailUi } from '@/stores/admin-order-detail-ui'

export function useStoreAdminOrderDetail() {
  return useAdminOrderDetailUi(useShallow((state) => ({
    dialog: state.dialog, openDialog: state.openDialog, closeDialog: state.closeDialog, reset: state.reset,
  })))
}
