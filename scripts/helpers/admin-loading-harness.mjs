import { sourceLoader } from './load-typescript.mjs'

export function filterUi() {
  let retries = 0
  const initial = { search: '', category: '', status: '', label: '', availability: '', minPrice: '', maxPrice: '', stockMin: '', stockMax: '', sort: 'newest', page: 1 }
  const state = {
    ...initial,
    setFilter: (name, value) => { state[name] = value; state.page = 1 },
    applyRanges: (ranges) => { Object.assign(state, ranges, { page: 1 }); return true },
    reset: () => Object.assign(state, initial),
  }
  const categories = { data: { data: [{ name: 'Necklaces', slug: 'necklaces' }] }, mutate: async () => { retries++ } }
  const stubs = {
    react: { useState: (value) => [value, () => {}] },
    '@/hooks/use-admin-endpoint': { useAdminCategories: () => categories },
    '@/stores/hooks/use-admin-product-filters': {
      useStoreAdminProductFilters: () => state,
      useStoreAdminProductFilter: (name) => ({ value: state[name], setFilter: state.setFilter }),
    },
  }
  for (const [module, names] of Object.entries({
    button: ['Button'], input: ['Input'], field: ['Field', 'FieldGroup', 'FieldLabel'],
    select: ['Select', 'SelectContent', 'SelectGroup', 'SelectItem', 'SelectTrigger', 'SelectValue'],
    sheet: ['Sheet', 'SheetClose', 'SheetContent', 'SheetDescription', 'SheetFooter', 'SheetHeader', 'SheetTitle', 'SheetTrigger'],
    skeleton: ['Skeleton'], 'api-feedback': ['ApiFeedback'],
  })) stubs[`@/components/ui/${module}`] = Object.fromEntries(names.map((name) => [name, name]))
  const { ProductFilters } = sourceLoader(stubs)('components/admin/products/product-filters.tsx')
  return { state, categories, render: () => ProductFilters({ searchRef: null }), retries: () => retries }
}

export function adminReadUi() {
  const categories = { isLoading: true }, product = { isLoading: true }, category = { isLoading: true }
  const stubs = {
    react: { useState: (value) => [value, () => {}], useRef: (value) => ({ current: value }) },
    'next/link': { default: 'Link' }, swr: { useSWRConfig: () => ({}) },
    '@/hooks/use-admin-endpoint': {
      useAdminCategories: () => categories, useAdminProduct: () => product, useAdminCategory: () => category,
      useAdminProducts: () => product, useAdminAccess: () => ({data: {data: {role: 'super_admin', permissions: []}}}),
    },
    '@/stores/hooks/use-admin-product-filters': {
      useStoreAdminProductFilters: () => ({ search: '', category: '', status: '', label: '', availability: '', minPrice: '', maxPrice: '', stockMin: '', stockMax: '', sort: 'newest', page: 1 }),
    },
    '@/hooks/use-api-request': { useApiRequest: () => ({}) },
    '@/hooks/use-debounced-value': { useDebouncedValue: (value) => value },
    '@/stores/hooks/use-toast': { useToast: () => ({}) },
    '@/components/admin/admin-page-header': { AdminPageHeader: 'Header' },
    '@/components/admin/confirm-dialog': { ConfirmDialog: 'Confirm' },
  }
  for (const [module, names] of Object.entries({ button: ['Button'], input: ['Input'], 'api-feedback': ['ApiFeedback'] })) {
    stubs[`@/components/ui/${module}`] = Object.fromEntries(names.map((name) => [name, name]))
  }
  for (const [file, name] of Object.entries({
    'product-form': 'ProductForm', 'product-editor-loading': 'ProductEditorLoading',
    'category-form': 'CategoryForm', 'category-editor-loading': 'CategoryEditorLoading',
    'products-table': 'ProductsTable', 'products-loading': 'ProductsLoading', 'product-filters': 'ProductFilters',
    'categories-table': 'CategoriesTable', 'categories-loading': 'CategoriesLoading',
  })) stubs[`./${file}`] = { [name]: name }
  return { load: sourceLoader(stubs), categories, product, category }
}
