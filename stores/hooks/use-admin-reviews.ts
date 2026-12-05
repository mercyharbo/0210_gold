import { useShallow } from 'zustand/react/shallow'
import { useAdminReviewsUi } from '@/stores/admin-reviews-ui'

export function useStoreAdminReviews() {
  return useAdminReviewsUi(useShallow((state) => ({
    search: state.search, status: state.status, rating: state.rating, page: state.page,
    filtersOpen: state.filtersOpen, selectedId: state.selectedId, moderation: state.moderation,
    setSearch: state.setSearch, setStatus: state.setStatus, setRating: state.setRating,
    setPage: state.setPage, setFiltersOpen: state.setFiltersOpen, setSelectedId: state.setSelectedId,
    setModeration: state.setModeration, reset: state.reset,
  })))
}
