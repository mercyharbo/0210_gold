import { useShallow } from 'zustand/react/shallow'
import { useAdminReviewsUi } from '@/stores/admin-reviews-ui'

export function useStoreAdminReviews() {
  return useAdminReviewsUi(useShallow((state) => ({
    search: state.search, status: state.status, rating: state.rating, page: state.page,
    checkedIds: state.checkedIds, selectedId: state.selectedId, moderation: state.moderation,
    setSearch: state.setSearch, setStatus: state.setStatus, setRating: state.setRating,
    setPage: state.setPage, setCheckedIds: state.setCheckedIds, setSelectedId: state.setSelectedId,
    resetFilters: state.resetFilters,
    setModeration: state.setModeration, reset: state.reset,
  })))
}
