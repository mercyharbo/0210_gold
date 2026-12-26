import assert from 'node:assert/strict'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { catalogCopyUi, copyProduct } from './helpers/catalog-copy-harness.mjs'

const load = sourceLoader()
const { productFormSchema, productFormValues, productPayload } = load('lib/validations/admin-product.ts')
const { guidePermissions, guideQuery, affectedGuideKey } = load('lib/products/admin-guides.ts')
const { useAdminProductGuidesUi } = load('stores/admin-product-guides-ui.ts')
const valid = () => ({ ...productFormValues(), name: 'Gold pendant', slug: 'gold-pendant',
  description: 'A confirmed description.', category_id: '00000000-0000-4000-8000-000000000001', price: '' })
const variant = (overrides = {}) => ({ size: 's', color: 'gold', price: '25000', stock: 2, image_ids: [], ...overrides })

test('configured variants are valid without a redundant parent price, reject malformed dimensions and stock', () => {
  const values = { ...valid(), uses_variants: true, variant_structure: 'both', variants: [variant(), variant({ size: 'm', price: '30000' })] }
  const parsed = productFormSchema.parse(values)
  const payload = productPayload(parsed)
  assert.equal(payload.variants.length, 2)
  assert.equal(payload.price, null)
  for (const rows of [[variant({ size: null, color: null })],
    [variant({ size: 'invalid' })], [variant({ price: '1.25' })],
    [variant(), variant()], [variant(), variant({ size: null })],
    [variant({ stock: 2147483647 }), variant({ size: 'm' })],
    [variant({ image_ids: ['00000000-0000-4000-8000-000000000002'] })]]) {
    assert.equal(productFormSchema.safeParse({ ...values, variants: rows }).success, false)
  }
  assert.equal(productFormSchema.safeParse({ ...values, gold_karats: ['18k'] }).success, false)
})

test('product guide permissions refuse writes to viewers and fail closed', () => {
  assert.deepEqual(guidePermissions(), { view: false, edit: false })
  assert.deepEqual(guidePermissions({ role: 'admin', permissions: ['products.view'] }), { view: true, edit: false })
  assert.deepEqual(guidePermissions({ role: 'admin', permissions: ['products.view', 'products.edit'] }), { view: true, edit: true })
  assert.deepEqual(guidePermissions({ role: 'super_admin', permissions: [] }), { view: true, edit: true })
  assert.deepEqual(guidePermissions({ role: 'customer', permissions: ['products.view', 'products.edit'] }), { view: false, edit: false })
})

test('guide filtering resets dialog and page, and logout state can be reset', () => {
  const state = useAdminProductGuidesUi.getState
  state().setPage(3)
  state().setDialog({ mode: 'edit', id: 'selected' })
  state().setKind('care')
  assert.equal(state().page, 1)
  assert.equal(state().dialog, null)
  assert.equal(guideQuery(state().kind, state().page), 'page=1&page_size=24&kind=care')
  state().setDialog({ mode: 'create' })
  state().reset()
  assert.equal(state().dialog, null)
  assert.equal(state().kind, '')
  assert.ok(affectedGuideKey('/api/admin/product-guides?page=1'))
  assert.ok(affectedGuideKey('/api/catalog/products/a'))
  assert.ok(!affectedGuideKey('/api/admin/orders'))
})

test('product menu allows read-only view, independently controls writes and hides stale actions', () => {
  const { ProductActions } = catalogCopyUi().load('components/admin/products/product-actions.tsx')
  const props = { product: copyProduct, disabled: false, onDelete: () => {} }
  const links = (tree) => findAll(tree,node => node.type === 'Link').map(node => node.props.href)
  const read = ProductActions({ ...props, permissions: { create: false, edit: false, delete: false } })
  assert.deepEqual(links(read), [`/admin/products/${copyProduct.id}`])
  const edit = ProductActions({ ...props, permissions: { create: false, edit: true, delete: false } })
  assert.ok(links(edit).includes(`/admin/products/${copyProduct.id}/edit`))
  assert.equal(ProductActions({ ...props, disabled: true, permissions: { create: true, edit: true, delete: true } }), null)
})

test('guide write actions are hidden for viewers and disabled for pending rows', () => {
  const stubs = {
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/status-badge': { StatusBadge: 'StatusBadge' },
    '@/components/ui/dropdown-menu': Object.fromEntries(['DropdownMenu', 'DropdownMenuContent', 'DropdownMenuItem', 'DropdownMenuTrigger'].map(name => [name, name])),
    '@/components/ui/table': Object.fromEntries(['Table', 'TableBody', 'TableCell', 'TableHead', 'TableHeader', 'TableRow'].map(name => [name, name])),
  }
  const { ProductGuidesTable } = sourceLoader(stubs)('components/admin/product-guides/product-guides-table.tsx')
  const props = { guides: [{ id: 'one', title: 'Care guide', kind: 'care', is_active: true, updated_at: '2026-12-21T00:00:00Z' }],
    onEdit: () => {}, onView: () => {}, onToggle: () => {} }
  const items = (tree) => findAll(tree, node => node.type === 'DropdownMenuItem')
  assert.equal(items(ProductGuidesTable({ ...props, disabled: false, canEdit: false })).length, 1)
  assert.equal(items(ProductGuidesTable({ ...props, disabled: false, canEdit: true })).length, 3)
  const pending = ProductGuidesTable({ ...props, disabled: true, canEdit: true })
  assert.equal(items(pending).length, 1)
  assert.equal(items(pending)[0].props.disabled, true)
})
