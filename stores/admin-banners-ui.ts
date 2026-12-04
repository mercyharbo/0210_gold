import { create } from 'zustand'

type Visibility = 'all' | 'active' | 'inactive'
type BannerUi = {
  search: string
  visibility: Visibility
  deletingId: string | null
  setSearch: (search: string) => void
  setVisibility: (visibility: Visibility) => void
  setDeletingId: (deletingId: string | null) => void
  reset: () => void
}
const defaults = { search: '', visibility: 'all' as Visibility, deletingId: null }

export const useAdminBannersUi = create<BannerUi>((set) => ({
  ...defaults,
  setSearch: (search) => set({ search }),
  setVisibility: (visibility) => set({ visibility }),
  setDeletingId: (deletingId) => set({ deletingId }),
  reset: () => set(defaults),
}))
