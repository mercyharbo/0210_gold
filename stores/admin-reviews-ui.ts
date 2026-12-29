import { create } from 'zustand'
import type { ReviewFilter } from '@/types/admin-reviews'

type ReviewUi = {
  search: string
  status: ReviewFilter
  rating: string
  page: number
  checkedIds: string[]
  setCheckedIds: (ids: string[]) => void
  resetFilters: () => void
  selectedId: string | null
  moderation: { id: string | null; status: 'approved' | 'rejected' } | null
  setSearch: (search: string) => void
  setStatus: (status: ReviewFilter) => void
  setRating: (rating: string) => void
  setPage: (page: number) => void
  setSelectedId: (selectedId: string | null) => void
  setModeration: (moderation: ReviewUi['moderation']) => void
  reset: () => void
}
const cleared = { checkedIds: [] as string[], selectedId: null, moderation: null }
const defaults = {
  search: '', status: 'pending' as ReviewFilter, rating: 'all', page: 1,
  ...cleared,
}

export const useAdminReviewsUi = create<ReviewUi>((set) => ({
  ...defaults,
  setSearch: (search) => set({ ...cleared, search, page: 1 }),
  setStatus: (status) => set({ ...cleared, status, page: 1 }),
  setRating: (rating) => set({ ...cleared, rating, page: 1 }),
  setPage: (page) => set({ ...cleared, page }),
  setCheckedIds: (checkedIds) => set({ checkedIds }),
  resetFilters: () => set({ ...cleared, status: defaults.status, rating: defaults.rating, page: 1 }),
  setSelectedId: (selectedId) => set({ selectedId }),
  setModeration: (moderation) => set({ moderation }),
  reset: () => set(defaults),
}))
