import { create } from 'zustand'
import type { ReviewFilter } from '@/types/admin-reviews'

type ReviewUi = {
  search: string
  status: ReviewFilter
  rating: string
  page: number
  filtersOpen: boolean
  selectedId: string | null
  moderation: { id: string; status: 'approved' | 'rejected' } | null
  setSearch: (search: string) => void
  setStatus: (status: ReviewFilter) => void
  setRating: (rating: string) => void
  setPage: (page: number) => void
  setFiltersOpen: (filtersOpen: boolean) => void
  setSelectedId: (selectedId: string | null) => void
  setModeration: (moderation: ReviewUi['moderation']) => void
  reset: () => void
}
const defaults = {
  search: '', status: 'pending' as ReviewFilter, rating: 'all', page: 1,
  filtersOpen: false, selectedId: null, moderation: null,
}

export const useAdminReviewsUi = create<ReviewUi>((set) => ({
  ...defaults,
  setSearch: (search) => set({ search, page: 1 }),
  setStatus: (status) => set({ status, page: 1 }),
  setRating: (rating) => set({ rating, page: 1 }),
  setPage: (page) => set({ page }),
  setFiltersOpen: (filtersOpen) => set({ filtersOpen }),
  setSelectedId: (selectedId) => set({ selectedId }),
  setModeration: (moderation) => set({ moderation }),
  reset: () => set(defaults),
}))
