import { sourceLoader } from './load-typescript.mjs'
import { findAll } from './profile-address-harness.mjs'

export const RINGS = '11111111-1111-4111-8111-111111111111'
export const CHAINS = '22222222-2222-4222-8222-222222222222'
export const RETIRED = '33333333-3333-4333-8333-333333333333'
export const categories = [
  { id: RINGS, name: 'Rings', description: 'Gold rings' },
  { id: CHAINS, name: 'Chains', description: null },
]
export const find = (node, type) => findAll(node, (child) => child.type === type)[0]

export function harness({ selected = [RINGS] } = {}) {
  const calls = [], toasts = [], errors = [], resets = [], saved = [], outdated = []
  const reads = {
    profile: { data: { data: { id: 'account-a' } } },
    categories: { data: { data: categories }, mutate: async () => { calls.push(['categories-refresh']) } },
    preferences: { data: { data: { category_ids: [RINGS] } },
      mutate: async (...args) => { calls.push(['preferences-mutate', ...args]) } },
  }
  const request = { loading: false, execute: async (...args) => {
    calls.push(args)
    return { success: true, status: 200, message: 'Shopping preferences saved.', data: { category_ids: args[2].category_ids } }
  } }
  const form = {
    control: {}, formState: { errors: {}, isDirty: true },
    reset: (value) => resets.push(value), clearErrors: () => {},
    setError: (name, value) => errors.push([name, value]),
    setValue: (...args) => calls.push(['setValue', ...args]),
    handleSubmit: (submit) => submit,
  }
  const load = sourceLoader({
    swr: { useSWRConfig: () => ({ cache: { get: (key) => reads[key] } }) },
    react: { useRef: () => ({ current: null }) },
    'react-hook-form': { useForm: () => form, useWatch: () => selected },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-account-endpoint': {
      accountProfileKey: 'profile', accountPreferencesKey: 'preferences',
      useAccountProfile: () => reads.profile, useAccountPreferences: () => reads.preferences,
    },
    '@/hooks/use-catalog-endpoint': { useCatalogCategories: () => reads.categories },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/ui/api-feedback': { ApiFeedback: 'ApiFeedback' },
    '@/components/ui/button': { Button: 'Button' },
    './profile-form-actions': { ProfileFormActions: 'Actions' },
    './preference-selection': { PreferenceSelection: 'Selection' },
    './profile-loading': { PreferencesLoading: 'PreferencesLoading' },
    './preference-category-option': { PreferenceCategoryOption: 'Option' },
    './profile-preferences-form': { ProfilePreferencesForm: function PreferencesForm() {} },
  })
  const { ProfilePreferencesTab } = load('components/profile/profile-preferences-tab.tsx')
  const { ProfilePreferencesForm } = load('components/profile/profile-preferences-form.tsx')
  const renderForm = (props = {}) => ProfilePreferencesForm({
    categories, savedIds: [RINGS], onSaved: (response) => saved.push(response),
    onCategoriesOutdated: () => outdated.push(true), ...props,
  })
  const submit = (categoryIds, savedIds = [RINGS]) => {
    selected = categoryIds
    return find(renderForm({ savedIds }), 'form').props.onSubmit({ categoryIds })
  }
  return { load, calls, toasts, errors, resets, saved, outdated, reads, request, form,
    tab: () => ProfilePreferencesTab(), renderForm, submit }
}
