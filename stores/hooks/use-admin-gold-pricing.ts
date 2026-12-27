import { useShallow } from 'zustand/react/shallow'
import { useGoldPricingUi } from '../admin-gold-pricing-ui'

export function useStoreGoldPricing() {
  return useGoldPricingUi(useShallow(({ filter, panel, setFilter, open, reset, marketKarat, reviewMarket }) => ({
    filter, panel, setFilter, open, reset, marketKarat, reviewMarket,
  })))
}
