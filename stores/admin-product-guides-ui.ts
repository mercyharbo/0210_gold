import { create } from 'zustand'

import type { CatalogGuide } from '@/types/catalog'

type GuideKind = '' | CatalogGuide['kind']
type GuideDialog = { mode: 'create' } | { mode: 'edit' | 'view'; id: string } | null
const initial = { kind: '' as GuideKind, page: 1, dialog: null as GuideDialog }

export const useAdminProductGuidesUi = create<typeof initial & {
  setKind: (kind: GuideKind) => void
  setPage: (page: number) => void
  setDialog: (dialog: GuideDialog) => void
  reset: () => void
}>((set) => ({
  ...initial,
  setKind: (kind) => set({ kind, page: 1, dialog: null }),
  setPage: (page) => set({ page: Math.max(1, page), dialog: null }),
  setDialog: (dialog) => set({ dialog }),
  reset: () => set(initial),
}))
