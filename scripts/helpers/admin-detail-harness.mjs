import { sourceLoader } from './load-typescript.mjs'
import { order } from './admin-orders-harness.mjs'

export function detailUi() {
  const access = { data: { data: { role: 'super_admin', permissions: [] } } }
  const calls = [], writes = [], toasts = [], fields = []
  let fail = null
  let refreshFailure = false
  const read = { isLoading: false, data: { data: order }, mutate: async () => {} }
  const ui = { dialog: null, openDialog: (orderId, action) => { ui.dialog = { orderId, action } }, closeDialog: () => { ui.dialog = null } }
  const form = { formState: { errors: {}, isSubmitting: false }, register: () => ({}),
    handleSubmit: (callback) => callback, reset: () => calls.push('reset'),
    setError: (...args) => fields.push(args) }
  const request = { loading: false, execute: async (...args) => {
    writes.push(args)
    if (fail) throw fail
    return { success: true, status: 200, message: 'Saved.', data: { ...order, fulfilment_status: 'processing' } }
  } }
  const stubs = {
    react: { useEffect: () => {} }, 'next/link': { default: 'Link' },
    swr: { useSWRConfig: () => ({ mutate: async (...args) => {
      calls.push(args)
      if (refreshFailure && typeof args[0] === 'function') throw new Error('Refresh unavailable')
    }, cache: new Map() }) },
    'react-hook-form': { useForm: () => form },
    '@/hooks/use-admin-endpoint': { useAdminOrder: () => read, useAdminAccess: () => access },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-admin-order-detail': { useStoreAdminOrderDetail: () => ui },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/admin/confirm-dialog': { ConfirmDialog: 'ConfirmDialog' },
  }
  for (const [file, names] of Object.entries({ button: ['Button'], 'api-feedback': ['ApiFeedback'],
    dialog: ['Dialog', 'DialogContent', 'DialogDescription', 'DialogFooter', 'DialogHeader', 'DialogTitle'],
    field: ['Field', 'FieldError', 'FieldGroup', 'FieldLabel'], textarea: ['Textarea'], input: ['Input'], 'status-badge': ['StatusBadge'] })) {
    stubs[`@/components/ui/${file}`] = Object.fromEntries(names.map((name) => [name, name]))
  }
  for (const name of ['Loading', 'Progress', 'Items', 'Customer', 'Payment', 'History', 'Actions']) {
    stubs[`./order-detail-${name.toLowerCase()}`] = { [`OrderDetail${name}`]: name }
  }
  stubs['./order-dispatch-dialog'] = { OrderDispatchDialog: 'DispatchDialog' }
  return { load: sourceLoader(stubs), access, read, request, ui, calls, writes, toasts, fields,
    fail: (error) => { fail = error }, failRefresh: () => { refreshFailure = true } }
}
