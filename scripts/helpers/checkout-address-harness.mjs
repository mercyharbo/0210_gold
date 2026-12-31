import { sourceLoader } from './load-typescript.mjs'

export const address = {
  id: 'home-id', is_default: true, label: 'Home', recipient_name: 'Delivery Recipient',
  phone: '08012345678', address_line_1: '12 Example Road', address_line_2: 'Flat 2',
  country: 'Nigeria', state: 'Lagos', local_area: 'Ikeja', locality: 'Example town',
  postal_code: '100001', delivery_notes: 'Call on arrival', created_at: '2026-12-03T00:00:00Z',
}

export function findAll(node, predicate) {
  if (!node || typeof node !== 'object') return []
  const children = Array.isArray(node) ? node : [node.props?.children]
  return [...(predicate(node) ? [node] : []), ...children.flatMap((child) => findAll(child, predicate))]
}

export function mountSavedAddresses() {
  const effects = [], writes = [], readFlags = [], dirty = new Set(), refs = [], state = []
  let index = 0, refIndex = 0, effectIndex = 0, recovery = null, retries = 0
  const previous = []
  const values = { email: 'account@example.invalid', recipient_name: 'Profile Customer', phone: '',
    address_line_1: '', state: '', local_area: '', locality: '' }
  const read = { data: { data: [address] }, isLoading: false, isValidating: false, mutate: async () => { retries++ } }
  const form = {
    control: {}, formState: { errors: {} }, getFieldState: (name) => ({ isDirty: dirty.has(name) }),
    getValues: (name) => name ? values[name] : values,
    setValue: (name, value, options) => { writes.push([name, value, options]); values[name] = value; if (options?.shouldDirty) dirty.add(name) },
    trigger: async () => {
      const result = load('lib/validations/checkout-details.ts').checkoutDetailsSchema.safeParse(values)
      form.formState.errors = result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], { message: issue.message }]))
      return result.success
    },
  }
  const load = sourceLoader({
    react: {
      useEffect: (effect, deps) => {
        const at = effectIndex++
        if (!previous[at] || deps.some((value, i) => value !== previous[at][i])) effects.push(effect)
        previous[at] = deps
      },
      useCallback: (fn) => fn,
      useRef: (value) => refs[refIndex++] ||= { current: value },
      useState: (initial) => { const at = index++; if (!(at in state)) state[at] = initial; return [state[at], (next) => { state[at] = next }] },
    },
    'react-hook-form': { useFormContext: () => form, useWatch: ({ name }) => name ? values[name] : values, Controller: 'Controller' },
    '@/hooks/use-account-endpoint': { useAccountAddresses: (enabled) => { readFlags.push(enabled); return read } },
    '@/lib/commerce/recovery': { readCheckoutRecovery: () => recovery },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/ui/field': { Field: 'Field', FieldLabel: 'FieldLabel', FieldGroup: 'FieldGroup', FieldError: 'FieldError' },
    '@/components/ui/select': Object.fromEntries(['Select', 'SelectContent', 'SelectItem', 'SelectTrigger', 'SelectValue', 'SelectGroup'].map((name) => [name, name])),
    '@/components/ui/input': { Input: 'Input' },
    '@/components/storefront/navigation-link': { default: 'Link' },
    '@/hooks/use-location-options': {
      useNigeriaStates: () => ({ data: { data: [{ value: 'Lagos' }] } }),
      useNigeriaLocalAreas: () => ({ isLoading: true, data: undefined }),
    },
    './checkout-text-field': { CheckoutTextField: 'TextField' },
    './checkout-saved-addresses': { CheckoutSavedAddresses: 'SavedAddresses' },
  })
  const { CheckoutSavedAddresses } = load('components/checkout/checkout-saved-addresses.tsx')
  return {
    load, read, values, dirty, writes, readFlags, form, retries: () => retries,
    recover: (value) => { recovery = value },
    render: (props = {}) => { index = 0; refIndex = 0; effectIndex = 0; return CheckoutSavedAddresses({ enabled: true, ...props }) },
    effects: () => { effects.splice(0).forEach((effect) => effect()) },
  }
}
