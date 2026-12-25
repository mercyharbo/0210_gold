import { useShallow } from 'zustand/react/shallow'
import { useAdminProductGuidesUi } from '@/stores/admin-product-guides-ui'

export function useStoreAdminProductGuides() {
  return useAdminProductGuidesUi(useShallow((state) => ({
    kind: state.kind,
    page: state.page,
    dialog: state.dialog,
    setKind: state.setKind,
    setPage: state.setPage,
    setDialog: state.setDialog,
  })))
}
