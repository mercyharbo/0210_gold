import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

test('mounted settings keep separate drafts and only expose permitted tabs', () => {
  const admin = { id: 'fixture', role: 'admin', permissions: ['gold_rates.view'] }
  const load = sourceLoader({
    '@/hooks/use-admin-endpoint': { useAdminAccess: () => ({ data: { data: admin } }) },
    '@/components/ui/api-feedback': { ApiFeedback: 'Feedback' },
    '@/components/ui/tabs': { Tabs: 'Tabs', TabsList: 'List', TabsContent: 'Content', TabsTrigger: 'Trigger' },
    '../admin-page-header': { AdminPageHeader: 'Header' },
    './pricing-tools': { PricingTools: 'Pricing' },
    './settings-section': { SettingsSection: 'Section' },
    './settings-loading': { SettingsLoading: 'Loading' },
  })
  const { AdminSettings } = load('components/admin/settings/admin-settings.tsx')
  const tabs = () => findAll(AdminSettings(), (node) => node.type === 'Trigger').map((node) => node.props.value)
  assert.deepEqual(tabs(), ['pricing'])
  admin.permissions = ['settings.view']
  assert.deepEqual(tabs(), ['general', 'delivery'])
  assert.equal(findAll(AdminSettings(), (node) => node.type === 'Content' && node.props.forceMount).length, 2)
  assert.equal(findAll(AdminSettings(), (node) => node.type === 'Section' && node.props.editable).length, 0)
  admin.role = 'super_admin'
  admin.permissions = []
  assert.deepEqual(tabs(), ['general', 'delivery', 'pricing'])
  assert.equal(findAll(AdminSettings(), (node) => node.type === 'Section' && node.props.editable).length, 2)
})

test('preview uses the draft delivery terms and never sends a settings write or private data', async () => {
  const calls = []
  const toasts = []
  const values = ['included', '1000', '25000']
  const load = sourceLoader({
    react: { useState: (value) => [value === '' ? '2000' : value, () => {}] },
    'react-hook-form': { useFormContext: () => ({ control: {} }), useWatch: () => values },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/input': { Input: 'Input' },
    '@/hooks/use-api-request': { useApiRequest: () => ({
      loading: false,
      execute: async (...args) => {
        calls.push(args)
        return { message: 'Preview ready.', data: { subtotal: '2000', total: '2000', delivery: '0', currency: 'NGN' } }
      },
    }) },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
  })
  const { PreviewPanel } = load('components/admin/settings/delivery-preview.tsx')
  const child = findAll(PreviewPanel(), (node) => node.props?.terms)[0]
  await child.type(child.props).props.onSubmit({ preventDefault() {} })
  assert.deepEqual(calls, [['post', '/admin/settings/delivery-preview', {
    delivery_mode: 'included', local_shipping_fee: '0', free_shipping_threshold: '0', subtotal: '2000',
  }]])
  assert.deepEqual(toasts, [['Preview ready.', 'success']])
})
