import { sourceLoader } from './load-typescript.mjs'

export const COPY_SOURCE = '00000000-0000-4000-8000-000000000001'
const IMAGE = '00000000-0000-4000-8000-000000000002'
export const copyProduct = {
  id: COPY_SOURCE, name: 'Gold ring', slug: 'gold-ring', description: 'A saved description.',
  category_id: COPY_SOURCE, category: { name: 'Gold', slug: 'gold' },
  price: null, stock: 7, status: 'active', pricing_type: 'starting_from',
  is_gold_karat_priced: true, uses_gold_options: true, sizes: ['one size'], colors: ['gold'], gold_karats: ['18k'],
  gold_options: [{ id: COPY_SOURCE, karat: '18k', weight_grams: '1', max_weight_grams: 20, stock: 7, available_stock: 6 }],
  images: [{ media_id: IMAGE, url: 'https://storage.example.com/ring.webp', alt: 'Gold ring', position: 0 }],
}
export const copyCategory = { id: COPY_SOURCE, name: 'Gold', slug: 'gold', description: 'A collection.', category_type: 'Gold',
  sku_code: 'BR', is_active: true, is_featured: true, sort_order: 2, featured_sort_order: 1, images: copyProduct.images }

export function catalogCopyUi() {
  const cache = new Map()
  const calls = [], toasts = [], defaults = [], resets = [], errors = []
  const product = { data: { data: copyProduct }, mutate: async () => { calls.push(['refresh-product']) } }
  const category = { data: { data: copyCategory }, mutate: async () => { calls.push(['refresh-category']) } }
  const form = { formState: { errors: {}, isSubmitting: false },
    handleSubmit: (handler) => handler, reset: (values) => resets.push(values), setError: (...args) => errors.push(args) }
  const request = { loading: false, execute: async (...args) => {
    calls.push(args)
    if (request.failure) throw request.failure
    return {
      message: request.message ?? 'Created successfully.',
      data: request.response ?? { ...(args[1].includes('categories') ? copyCategory : copyProduct), id: IMAGE },
    }
  } }
  const stubs = {
    react: { useState: (value) => [value, () => {}], useRef: (value) => ({ current: value }) },
    'next/link': { default: 'Link' }, 'next/navigation': { useRouter: () => ({ push: (path) => calls.push(['navigate', path]), refresh: () => {} }) },
    'react-hook-form': { useForm: (options) => { defaults.push(options.defaultValues); return form }, FormProvider: 'Provider' },
    swr: { useSWRConfig: () => ({ cache, mutate: async () => {} }) },
    '@/hooks/use-admin-endpoint': {
      useAdminCategories: () => ({ data: { data: [copyCategory] }, mutate: async () => {} }),
      adminProductKey: (id) => `/api/admin/products/${id}`,
      useAdminProduct: (id) => { calls.push(['read-product', id]); return product },
      useAdminCategory: (id) => { calls.push(['read-category', id]); return category },
    },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/admin/admin-page-header': { AdminPageHeader: 'Heading' },
    './product-edit-controls': { ProductSaveActions: 'SaveActions', ProductReload: 'ProductReload' },
    './product-form': { ProductForm: 'ProductForm' }, './category-form': { CategoryForm: 'CategoryForm' },
    './product-editor-loading': { ProductEditorLoading: 'ProductLoading' },
    './category-editor-loading': { CategoryEditorLoading: 'CategoryLoading' },
    './product-general-fields': { ProductGeneralFields: 'General' }, './product-pricing-fields': { ProductPricingFields: 'Pricing' },
    './product-content-fields': { ProductContentFields: 'ContentFields' },
    './product-guides-card': { ProductGuidesCard: 'Guides' },
    './product-authenticity': { ProductAuthenticity: 'Authenticity' },
    './product-related-selector': { ProductRelatedSelector: 'Related' },
    './product-classification': { ProductClassification: 'Classification' },
    './product-inventory-source': { ProductInventorySource: 'InventorySource' },
    './product-images': { ProductImages: 'Images' }, './category-image': { CategoryImage: 'CategoryImage' },
    './category-fields': { CategoryDetailsFields: 'CategoryDetails', CategoryVisibilityFields: 'Visibility' },
  }
  for (const [file, names] of Object.entries({ button: ['Button'], 'api-feedback': ['ApiFeedback'],
    'dropdown-menu': ['DropdownMenu', 'DropdownMenuContent', 'DropdownMenuGroup', 'DropdownMenuItem', 'DropdownMenuTrigger'] })) {
    stubs[`@/components/ui/${file}`] = Object.fromEntries(names.map((name) => [name, name]))
  }
  const load = sourceLoader(stubs)
  return { load, cache, calls, toasts, defaults, resets, errors, form, request, product, category }
}
