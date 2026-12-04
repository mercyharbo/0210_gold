import { create } from 'zustand'

type Selection = { productId: string | null; size: string | null; color: string | null; karat: string | null; goldOptionId: string | null; weight: string }
const empty: Selection = { productId: null, size: null, color: null, karat: null, goldOptionId: null, weight: '1' }
export const useCatalogSelection = create<
  Selection & {
    select: (values: Partial<Selection>) => void
    reset: () => void
  }
>((set) => ({ ...empty, select: (values) => set(values), reset: () => set(empty) }))
