import { create } from 'zustand'
import { validateProductRangeFilters } from '@/lib/validations/admin-product-filters'

export const initialProductFilters = {
  search: '',
  category: '',
  status: '',
  label: '',
  availability: '',
  minPrice: '',
  maxPrice: '',
  stockMin: '',
  stockMax: '',
  sort: 'newest',
  page: 1,
}

export type ProductListFilters = typeof initialProductFilters
export type ProductRanges = Pick<ProductListFilters, 'minPrice' | 'maxPrice' | 'stockMin' | 'stockMax'>
type FilterName = Exclude<keyof ProductListFilters, 'page'>

export const useAdminProductsUi = create<ProductListFilters & {
  setFilter: (name: FilterName, value: string) => void
  applyRanges: (ranges: ProductRanges) => boolean
  setPage: (page: number) => void
  reset: () => void
}>((set) => ({
  ...initialProductFilters,
  setFilter: (name, value) => set({ [name]: value, page: 1 }),
  applyRanges: (ranges) => {
    if (validateProductRangeFilters(ranges).hasErrors) return false
    set({ ...ranges, page: 1 })
    return true
  },
  setPage: (page) => set({ page: Math.max(1, page) }),
  reset: () => set(initialProductFilters),
}))
