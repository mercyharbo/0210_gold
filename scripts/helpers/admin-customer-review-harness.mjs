import { sourceLoader } from './load-typescript.mjs'
import { findAll } from './admin-ui-harness.mjs'

const date = '2026-12-04T12:00:00Z'

// Synthetic records shaped like the generated contracts; no real identities.
export const customer = {
  profile: {
    id: 'identity_example', email: 'ada@example.com', name: 'Ada Example', first_name: 'Ada', last_name: 'Example',
    phone: null, role: 'customer', created_at: date, updated_at: date,
  },
  order_count: 3, paid_order_count: 2, paid_total: '240000.00',
  purchase_count: 1, purchase_total: '120000.00',
}

export const review = {
  id: '00000000-0000-4000-8000-000000000201', product_id: '00000000-0000-4000-8000-000000000301',
  customer_id: 'identity_example', rating: 4, comment: 'Lovely chain.', status: 'pending', verified_purchase: true,
  created_at: date, updated_at: date, moderation_note: null, moderated_by: null,
  customer: { id: 'identity_example', name: 'Ada Example', email: 'ada@example.com' },
  product: { id: '00000000-0000-4000-8000-000000000301', name: 'Gold chain', slug: 'gold-chain', image_url: null, image_alt: null },
}

const ui = (entries) => Object.fromEntries(Object.entries(entries).map(([file, names]) =>
  [`@/components/ui/${file}`, Object.fromEntries(names.map((name) => [name, name]))]))

// Controllers with mocked SWR reads and store state; child components are stubbed by name.
export function readUi(debounce = value => value) {
  const keys = [], orderOptions = []
  const reads = { access: { data: { data: { role: 'super_admin', permissions: [] } } }, metrics: {}, customers: {}, customer: {}, orders: {}, reviews: {} }
  const store = {
    customers: { buyer: 'all', sort: 'joined', direction: 'desc', search: '', page: 1, orderPage: 1, setSearch() {}, setPage() {}, setOrderPage() {} },
    reviews: { checkedIds: [], search: '', status: 'pending', rating: 'all', page: 1, selectedId: null, moderation: null,
      setSearch() {}, setStatus() {}, setPage() {} },
  }
  const load = sourceLoader({
    react: { useEffect() {} },
    'next/link': { default: 'Link' },
    '@/hooks/use-debounced-value': { useDebouncedValue: debounce },
    '@/hooks/use-admin-endpoint': {
      useAdminAccess: () => reads.access,
      useAdminCustomerMetrics: () => reads.metrics,
      useAdminCustomers: (query) => { keys.push(`customers:${query}`); return reads.customers },
      useAdminCustomer: () => reads.customer,
      useAdminOrders: (query, options) => { keys.push(`orders:${query}`); orderOptions.push(options); return reads.orders },
      useAdminReviews: (query) => { keys.push(`reviews:${query}`); return reads.reviews },
    },
    '@/stores/hooks/use-admin-customers': { useStoreAdminCustomers: () => store.customers },
    '@/stores/hooks/use-admin-reviews': { useStoreAdminReviews: () => store.reviews },
    '@/components/admin/admin-page-header': { AdminPageHeader: 'Header' },
    './directory-metrics': { DirectoryMetrics: 'Metrics' },
    './customer-toolbar': { CustomerToolbar: 'Toolbar' },
    './customers-view': { CustomersView: 'Customers' },
    './customer-detail-view': { CustomerDetailView: 'Detail' },
    './customer-orders': { CustomerOrders: 'Orders' },
    './reviews-table': { ReviewsTable: 'Table' },
    './review-filters': { ReviewFilters: 'Filters' },
    './review-detail-sheet': { ReviewDetailSheet: 'Details' },
    './moderation-dialog': { ModerationDialog: 'Moderation' },
    ...ui({ button: ['Button'], input: ['Input'], tabs: ['Tabs', 'TabsContent', 'TabsList', 'TabsTrigger'] }),
  })
  return {
    keys, orderOptions, reads, store,
    customers: () => load('components/admin/customers/admin-customers.tsx').AdminCustomers(),
    detail: (customerId) => load('components/admin/customers/admin-customer-detail.tsx').AdminCustomerDetail({ customerId }),
    reviews: () => load('components/admin/reviews/admin-reviews.tsx').AdminReviews(),
  }
}

// The real moderation dialog with mocked form, request transport, toast and SWR cache.
export function moderationUi(record = review, { loading = false, batch, status = 'approved' } = {}) {
  const calls = [], toasts = [], closed = [], errors = [], resets = [], refreshes = []
  let defaults, failure, refreshFails = false

  class ApiError extends Error {
    constructor(options) { super(options.message); Object.assign(this, options) }
  }
  const request = {
    loading,
    execute: async (...args) => {
      calls.push(args)
      if (failure) throw new ApiError(failure)
      return { message: 'Review moderation saved.', data: { ...record, ...args[2] } }
    },
  }
  const form = {
    formState: { errors: {} }, register: () => ({}),
    handleSubmit: (submit) => submit,
    setError: (...args) => errors.push(args),
    reset: (value) => resets.push(value),
  }
  const load = sourceLoader({
    swr: { useSWRConfig: () => ({ cache: new Map(), mutate: async (matcher, data, options) => {
      refreshes.push({ matcher, data, options })
      if (refreshFails && !options) throw new Error('Refresh failed')
    } }) },
    'react-hook-form': { useForm: (options) => { defaults = options.defaultValues; return form } },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/lib/api/client': { ApiError },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/stores/hooks/use-admin-reviews': { useStoreAdminReviews: () => ({
      moderation: { id: batch ? null : record.id, status }, setCheckedIds: () => {}, setModeration: (value) => closed.push(value),
    }) },
    ...ui({
      dialog: ['Dialog', 'DialogContent', 'DialogHeader', 'DialogTitle', 'DialogDescription', 'DialogFooter'],
      button: ['Button'], label: ['Label'], textarea: ['Textarea'],
    }),
  })
  const { ModerationDialog } = load('components/admin/reviews/moderation-dialog.tsx')
  const render = () => ModerationDialog(batch ? { batch } : { review: record })
  const findForm = (tree) => findAll(tree, (node) => node.type === 'form')[0]

  render()
  return {
    calls, toasts, closed, errors, resets, refreshes, render,
    get defaults() { return defaults },
    fail: (value) => { failure = value },
    failRefresh: () => { refreshFails = true },
    submit: (note) => findForm(render()).props.onSubmit({ moderation_note: note }),
  }
}
