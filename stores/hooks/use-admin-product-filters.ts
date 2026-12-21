import { useShallow } from 'zustand/react/shallow'
import { useAdminProductsUi, type ProductListFilters } from '@/stores/admin-products-ui'

export function useStoreAdminProductFilters() {
  return useAdminProductsUi(useShallow((state) => ({
    search: state.search,
    category: state.category,
    status: state.status,
    label: state.label,
    availability: state.availability,
    minPrice: state.minPrice,
    maxPrice: state.maxPrice,
    stockMin: state.stockMin,
    stockMax: state.stockMax,
    sort: state.sort,
    page: state.page,
    setFilter: state.setFilter,
    applyRanges: state.applyRanges,
    setPage: state.setPage,
    reset: state.reset,
  })))
}

export function useStoreAdminProductFilter(name: Exclude<keyof ProductListFilters, 'search' | 'page'>) {
  return useAdminProductsUi(useShallow((state) => ({ value: state[name], setFilter: state.setFilter })))
}
