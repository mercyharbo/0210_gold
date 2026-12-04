import { sourceLoader } from './load-typescript.mjs'

export const BANNER_ID = '00000000-0000-4000-8000-000000000001'
export const IMAGE_ID = '00000000-0000-4000-8000-000000000002'
export const savedBanner = {
  id: BANNER_ID, title: 'Everyday gold', description: 'Explore the collection.', route: '/shop',
  is_active: false, sort_order: 0, created_at: '2026-12-04T10:00:00Z', updated_at: '2026-12-04T10:00:00Z',
  images: [{ media_id: IMAGE_ID, alt: 'Gold jewellery', url: 'https://storage.example.com/banner.webp', position: 0 }],
}

export function bannerUi() {
  const calls = [], toasts = [], resets = [], fieldErrors = [], navigation = []
  const state = { search: '', visibility: 'all', deletingId: null,
    setSearch: (search) => { state.search = search },
    setVisibility: (value) => { state.visibility = value },
    setDeletingId: (id) => { state.deletingId = id } }
  const read = { data: { data: [savedBanner] }, isLoading: false, isValidating: false,
    mutate: async () => { calls.push(['read-refresh']) } }
  const detail = { data: { data: savedBanner }, isLoading: false, mutate: read.mutate }
  const request = { loading: false, execute: async (...args) => {
    calls.push(args)
    if (request.failure) throw request.failure
    return { data: savedBanner, message: 'Saved by API.' }
  } }
  const form = { control: {}, formState: { errors: {}, isSubmitting: false },
    reset: (values) => resets.push(values), setError: (...args) => fieldErrors.push(args),
    handleSubmit: (handler) => handler }
  let refreshFailure = false
  const stubs = {
    react: { useState: (initial) => [initial, () => {}], useRef: (value) => ({ current: value }) },
    'next/link': { default: 'Link' },
    'next/navigation': { useRouter: () => ({ push: (path) => navigation.push(path), refresh: () => navigation.push('refresh') }) },
    'react-hook-form': { useForm: () => form, FormProvider: 'Provider' },
    swr: { useSWRConfig: () => ({ cache: new Map(), mutate: async (predicate) => {
      calls.push(['cache', predicate('/api/admin/banners'), predicate('/api/catalog/banners'), predicate('/api/admin/products')])
      if (refreshFailure) throw new Error('Refresh failed')
    } }) },
    '@/hooks/use-admin-endpoint': { useAdminBanners: () => read, useAdminBanner: (id) => { calls.push(['detail-key', id]); return detail } },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-admin-banners': { useStoreAdminBanners: () => state },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/admin/admin-page-header': { AdminPageHeader: 'Heading' },
    '@/components/admin/confirm-dialog': { ConfirmDialog: 'ConfirmDialog' },
    './banner-card': { BannerCard: 'BannerCard' }, './banner-image': { BannerImage: 'BannerImage' },
    './banner-form': { BannerForm: 'BannerForm' },
    './banner-fields': { BannerDetailsFields: 'Details', BannerSettingsFields: 'Settings', BannerPreview: 'Preview' },
    './banners-loading': { BannersLoading: 'Loading', BannerEditorLoading: 'EditorLoading' },
  }
  for (const [file, names] of Object.entries({ button: ['Button'], input: ['Input'], 'api-feedback': ['ApiFeedback'],
    select: ['Select', 'SelectTrigger', 'SelectValue', 'SelectContent', 'SelectItem'] })) {
    stubs[`@/components/ui/${file}`] = Object.fromEntries(names.map((name) => [name, name]))
  }
  const load = sourceLoader(stubs)
  return { load, calls, toasts, resets, fieldErrors, navigation, state, read, detail, request, form,
    failRefresh: () => { refreshFailure = true } }
}
