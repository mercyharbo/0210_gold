import { sourceLoader } from './load-typescript.mjs'

export const address = {
  id: 'address-id', label: null, recipient_name: 'Ada James', phone: '08012345678',
  address_line_1: '12 Example Road', address_line_2: null, country: 'Nigeria',
  state: 'Lagos', local_area: 'Ikeja', locality: null, postal_code: null,
  delivery_notes: null, is_default: false, created_at: '2026-12-03T00:00:00Z',
}

export function findAll(node, predicate) {
  if (!node || typeof node !== 'object') return []
  const children = Array.isArray(node) ? node : [node.props?.children]
  return [...(predicate(node) ? [node] : []), ...children.flatMap((child) => findAll(child, predicate))]
}

export function addressHarness() {
  const calls = [], toasts = [], errors = [], focused = [], resets = [], closed = []
  const states = { data: { data: [{ label: 'Lagos', value: 'Lagos' }] } }
  const areas = { data: { data: [{ label: 'Ikeja', value: 'Ikeja' }] } }
  const read = { data: { data: [address] }, mutate: async () => { calls.push(['refresh']) } }
  const request = { loading: false, execute: async (...args) => {
    calls.push(args)
    return { message: 'Saved by API.', data: address }
  } }
  let selectedState = 'Lagos', stateIndex = 0
  const values = []
  const form = {
    control: {}, formState: { errors: {}, isSubmitting: false },
    reset: (value) => resets.push(value), register: () => ({}),
    setError: (name, value) => errors.push([name, value]),
    setFocus: (name) => focused.push(name), setValue: (...args) => calls.push(['setValue', ...args]),
    handleSubmit: (submit) => submit,
  }
  const stubs = {
    react: { useEffect: () => {}, useState: (initial) => {
      const index = stateIndex++
      if (!(index in values)) values[index] = initial
      return [values[index], (next) => { values[index] = next }]
    } },
    'react-hook-form': { Controller: 'Controller', useForm: () => form, useWatch: () => selectedState },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-location-options': {
      useNigeriaStates: () => states, useNigeriaLocalAreas: () => areas,
    },
    '@/hooks/use-account-endpoint': { accountAddressesKey: '/api/account/addresses', useAccountAddresses: () => read },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    swr: { useSWRConfig: () => ({ cache: { get: () => ({ error: read.error }) } }) },
    './profile-address-card': { ProfileAddressCard: 'AddressCard' },
    './profile-address-dialog': { ProfileAddressDialog: 'AddressDialog' },
    '@/components/admin/confirm-dialog': { ConfirmDialog: 'ConfirmDialog' },
    '@/components/ui/api-feedback': { ApiFeedback: 'ApiFeedback' },
  }
  for (const [file, names] of Object.entries({
    button: ['Button'], checkbox: ['Checkbox'], input: ['Input'], textarea: ['Textarea'],
    field: ['Field', 'FieldError', 'FieldGroup', 'FieldLabel'],
    dialog: ['Dialog', 'DialogContent', 'DialogDescription', 'DialogFooter', 'DialogHeader', 'DialogTitle'],
    select: ['Select', 'SelectContent', 'SelectGroup', 'SelectItem', 'SelectTrigger', 'SelectValue'],
  })) stubs[`@/components/ui/${file}`] = Object.fromEntries(names.map((name) => [name, name]))
  const load = sourceLoader(stubs)
  const { ProfileAddressDialog } = load('components/profile/profile-address-dialog.tsx')
  const { ProfileAddressesTab } = load('components/profile/profile-addresses-tab.tsx')
  const dialog = (savedAddress = null) => ProfileAddressDialog({
    open: true, address: savedAddress, onOpenChange: (open) => closed.push(open),
    onSaved: read.mutate,
  })
  return {
    load, calls, toasts, errors, focused, resets, closed, states, areas, read, request, form,
    dialog, tab: () => { stateIndex = 0; return ProfileAddressesTab() },
    selectState: (state) => { selectedState = state },
  }
}
