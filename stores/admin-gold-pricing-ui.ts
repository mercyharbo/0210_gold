import { create } from 'zustand'
import type { Basis, RateFilter } from '@/lib/pricing/gold-pricing'

type Panel = 'purities' | 'choose' | { karat: string; basis: Basis } | null

type PricingUi = {
  marketKarat: string | null
  reviewMarket: (karat: string | null) => void
  filter: RateFilter
  panel: Panel
  setFilter: (filter: RateFilter) => void
  open: (panel: Panel) => void
  reset: () => void
}

export const useGoldPricingUi = create<PricingUi>((set) => ({
  filter: 'All',
  panel: null,
  marketKarat: null,
  reviewMarket: (marketKarat) => set({ marketKarat }),
  setFilter: (filter) => set({ filter }),
  open: (panel) => set({ panel }),
  reset: () => set({ filter: 'All', panel: null, marketKarat: null }),
}))
