import { useShallow } from 'zustand/react/shallow'
import { useAdminBannersUi } from '@/stores/admin-banners-ui'

export function useStoreAdminBanners() {
  return useAdminBannersUi(useShallow((state) => ({
    search: state.search, visibility: state.visibility, deletingId: state.deletingId,
    setSearch: state.setSearch, setVisibility: state.setVisibility,
    setDeletingId: state.setDeletingId, reset: state.reset,
  })))
}
