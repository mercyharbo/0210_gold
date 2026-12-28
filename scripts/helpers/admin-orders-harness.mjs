import { sourceLoader } from './load-typescript.mjs'

export const order = {
  id: '00000000-0000-4000-8000-000000000001', checkout_type: 'guest', status: 'paid', review_reason: null,
  items: [], shipping: { name: 'Ada James', phone: '08012345678', address: '12 Example Road', country: 'Nigeria',
    state: 'Lagos', local_area: 'Ikeja', locality: null },
  subtotal: '100.01', delivery: '50.00', total: '150.01', currency: 'NGN',
  created_at: '2026-12-04T10:00:00Z', expires_at: '2026-12-04T10:30:00Z',
  payment_attempts: [], fulfilment_status: 'unfulfilled', carrier: null, tracking_reference: null,
  fulfilment_history: [], customer_id: null, customer_email: 'fixture@example.test', audit: [],
}

export function ordersUi() {
  const reads = [], toasts = []
  let refreshes = 0
  const read = { isLoading: true, isValidating: true, mutate: async () => { refreshes++ } }
  const stubs = {
    'next/link': { default: 'Link' },
    '@/components/ui/date-picker': { DatePicker: 'DatePicker' },
    '@/hooks/use-admin-endpoint': { useAdminOrders: (key) => { reads.push(key); return read } },
    '@/hooks/use-debounced-value': { useDebouncedValue: (value) => value },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...values) => toasts.push(values) }) },
    '@/components/admin/admin-page-header': { AdminPageHeader: 'Heading' },
  }
  for (const [file, names] of Object.entries({
    button: ['Button'], input: ['Input'], 'api-feedback': ['ApiFeedback'], skeleton: ['Skeleton'],
    'status-badge': ['StatusBadge'], field: ['Field', 'FieldLabel', 'FieldGroup', 'FieldError'],
    select: ['Select', 'SelectContent', 'SelectGroup', 'SelectItem', 'SelectTrigger', 'SelectValue'],
    sheet: ['Sheet', 'SheetClose', 'SheetContent', 'SheetDescription', 'SheetFooter', 'SheetHeader', 'SheetTitle', 'SheetTrigger'],
    popover: ['Popover', 'PopoverTrigger', 'PopoverContent'], calendar: ['Calendar'],
    'dropdown-menu': ['DropdownMenu', 'DropdownMenuContent', 'DropdownMenuGroup', 'DropdownMenuItem', 'DropdownMenuTrigger'],
    table: ['Table', 'TableBody', 'TableCell', 'TableHead', 'TableHeader', 'TableRow'],
  })) stubs[`@/components/ui/${file}`] = Object.fromEntries(names.map((name) => [name, name]))
  for (const [file, names] of Object.entries({
    'orders-filters': ['OrdersFilters', 'OrdersFilters'], 'admin-orders-table': ['AdminOrdersTable', 'OrdersTable'],
    'orders-loading': ['OrdersLoading', 'OrdersLoading'], 'order-filter-select': ['OrderFilterSelect', 'FilterSelect'],
    'order-date-filter': ['OrderDateFilter', 'DateFilter'], 'order-row-actions': ['OrderRowActions', 'RowActions'],
  })) stubs[`./${file}`] = { [names[0]]: names[1] }
  const load = sourceLoader(stubs)
  const { useAdminOrdersUi: store } = load('stores/admin-orders-ui.ts')
  stubs['@/stores/hooks/use-admin-orders'] = {
    useStoreAdminOrders: () => ({ filters: store.getState(), ...store.getState() }),
    useStoreOrderDatePicker: () => store.getState(),
  }
  const { AdminOrdersClient } = load('components/admin/orders/admin-orders-client.tsx')
  return { load, store, read, reads, toasts, refreshes: () => refreshes, render: AdminOrdersClient }
}
