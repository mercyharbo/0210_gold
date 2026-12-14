import { sourceLoader } from './load-typescript.mjs'
import { findAll } from './admin-ui-harness.mjs'

// Synthetic records shaped like the generated contracts; no real identities.
export const settings = {
  store_name: '0210 Gold', support_email: 'support@example.com', support_phone: '', store_address: '',
  business_hours: 'Monday to Friday, 9 am to 5 pm', primary_currency: 'NGN', gbp_rate: '2100.00', usd_rate: '1600.00',
  local_shipping_fee: '5000.00', uk_shipping_rate_per_kg: '12000.00', free_shipping_threshold: '100000.00',
}

export const member = {
  id: 'identity/ada 1', name: 'Ada Example', email: 'ada@example.com', role: 'admin',
  permissions: ['orders.view', 'orders.manage_delivery'],
}

const ui = (entries) => Object.fromEntries(Object.entries(entries).map(([file, names]) =>
  [`@/components/ui/${file}`, Object.fromEntries(names.map((name) => [name, name]))]))

class ApiError extends Error {
  constructor(options) { super(options.message); Object.assign(this, options) }
}

// Shared mocks for the request transport, toast, SWR cache and React Hook Form.
function mocks({ loading = false, response }) {
  const state = { calls: [], toasts: [], errors: [], resets: [], refreshes: [], failure: null, refreshFails: false }
  const request = {
    loading,
    execute: async (...args) => {
      state.calls.push(args)
      if (state.failure) throw new ApiError(state.failure)
      return response(args)
    },
  }
  const form = {
    control: {}, formState: { errors: {}, isDirty: true }, register: () => ({}),
    handleSubmit: (submit) => submit,
    setError: (...args) => state.errors.push(args),
    reset: (value) => state.resets.push(value),
  }
  const modules = {
    react: { useMemo: (create) => create(), useId: () => 'id', useState: (value) => [value, () => {}] },
    swr: { useSWRConfig: () => ({
      cache: { keys: () => ['/api/admin/users?page=1&page_size=24'], get: () => ({ error: state.refreshFails ? {} : undefined }) },
      mutate: async (matcher, data, options) => { state.refreshes.push({ matcher, data, options }) },
    }) },
    'react-hook-form': { useForm: (options) => { state.options = options; return form }, useWatch: () => state.role ?? 'admin' },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/lib/api/client': { ApiError },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => state.toasts.push(args) }) },
  }
  return { state, modules }
}

const formIn = (tree) => findAll(tree, (node) => node.type === 'form')[0]

export function settingsUi({ latest = settings, loading = false } = {}) {
  const { state, modules } = mocks({ loading, response: ([, , body]) => ({ message: 'Settings saved.', data: body }) })
  const load = sourceLoader({
    ...modules,
    '@/hooks/use-catalog-endpoint': { catalogSettingsKey: '/api/catalog/settings', useCatalogSettings: () => ({ data: { data: latest } }) },
    './settings-fields': { SettingsFields: 'Fields' },
    ...ui({ button: ['Button'], field: ['FieldError'] }),
  })
  const { SettingsForm } = load('components/admin/settings/settings-form.tsx')
  return {
    state,
    render: (section, props = settings) => SettingsForm({ section, settings: props }),
    submit: (section, values, props) => formIn(SettingsForm({ section, settings: props ?? settings })).props.onSubmit(values),
  }
}

export function rolesUi({ user = member, currentId = 'identity_boss', loading = false } = {}) {
  const { state, modules } = mocks({ loading, response: ([, , body]) => ({ message: 'Access updated.', data: { ...user, ...body } }) })
  const load = sourceLoader({
    ...modules,
    '@/hooks/use-admin-endpoint': { useAdminUsers: (query) => { state.lookupQuery = query; return {} } },
    './account-lookup': { AccountLookup: 'Lookup' },
    './permission-fields': { PermissionFields: 'Permissions' },
    ...ui({
      button: ['Button'], field: ['Field', 'FieldError', 'FieldLabel'], input: ['Input'],
      sheet: ['Sheet', 'SheetClose', 'SheetContent', 'SheetDescription', 'SheetFooter', 'SheetHeader', 'SheetTitle', 'SheetTrigger'],
    }),
  })
  const { RoleEditor } = load('components/admin/user-roles/role-editor.tsx')
  const render = () => RoleEditor({ user, currentId, children: 'Trigger' })
  render()
  return { state, render, form: () => formIn(render()), submit: (values) => formIn(render()).props.onSubmit(values) }
}

export function pageUi(access) {
  const keys = []
  const load = sourceLoader({
    '@/hooks/use-debounced-value': { useDebouncedValue: (value) => value },
    '@/hooks/use-admin-endpoint': {
      useAdminAccess: () => access,
      useAdminUsers: (query) => { keys.push(query); return { data: { data: { items: [member], total: 1, page: 1, page_size: 24 } } } },
    },
    '@/stores/hooks/use-admin-user-roles': { useStoreAdminUserRoles: () => ({ search: '', role: 'all', page: 1, setSearch() {}, setRole() {}, setPage() {}, reset() {} }) },
    '../admin-page-header': { AdminPageHeader: 'Header' },
    './role-editor': { RoleEditor: 'Editor' },
    './user-roles-table': { UserRolesTable: 'Table' },
    './user-roles-loading': { UserRolesLoading: 'Loading' },
    ...ui({ button: ['Button'], 'api-feedback': ['ApiFeedback'], input: ['Input'], skeleton: ['Skeleton'] }),
  })
  const tree = load('components/admin/user-roles/user-roles.tsx').UserRoles()
  return { keys, tree }
}
