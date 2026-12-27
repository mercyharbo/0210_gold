import { create } from 'zustand'
import type { Basis, RateFilter } from '@/lib/pricing/gold-pricing'

type Panel = 'purities' | 'choose' | { karat: string; basis: Basis } | null

type PricingUi = {
  filter: RateFilter
  panel: Panel
  setFilter: (filter: RateFilter) => void
  open: (panel: Panel) => void
  reset: () => void
}

export const useGoldPricingUi = create<PricingUi>((set) => ({
  filter: 'All',
  panel: null,
  setFilter: (filter) => set({ filter }),
  open: (panel) => set({ panel }),
  reset: () => set({ filter: 'All', panel: null }),
}))
