import assert from 'node:assert/strict'
import test from 'node:test'
import { findAll } from './helpers/admin-ui-harness.mjs'
import { sourceLoader } from './helpers/load-typescript.mjs'

const load = sourceLoader({
  './category-actions': { CategoryActions: 'Actions' },
  '@/components/ui/status-badge': { StatusBadge: 'Badge' },
  '@/components/ui/tooltip': { Tooltip: 'Tooltip', TooltipTrigger: 'Trigger', TooltipContent: 'Hint' },
  'next/link': { default: 'Link' },
  'next/image': { default: 'Image' },
})
const { categorySkuCode, filterCategories } = load('lib/catalog/category-search.ts')
const { CategoriesTable } = load('components/admin/categories/categories-table.tsx')
const rows = [
  { id: 'a', name: 'Bands', slug: 'fine-gold', images: [], sku_code: 'RG' },
  { id: 'b', name: 'Solitaire', slug: 'single', images: [], sku_code: 'RG' },
  { id: 'c', name: 'Bracelets', slug: 'bracelets', images: [], sku_code: null },
]

test('category search trims input and matches names, slugs and shared SKU codes', () => {
  assert.deepEqual(filterCategories(rows, '  rG '), rows.slice(0, 2))
  assert.deepEqual(filterCategories(rows, 'FINE-GOLD'), [rows[0]])
  assert.deepEqual(filterCategories(rows, 'bRaCELet'), [rows[2]])
  assert.equal(filterCategories(rows, '  '), rows)
  assert.deepEqual(filterCategories(rows, 'BR-0001'), [])
})

test('missing and invalid codes never generate a guessed family code', () => {
  for (const sku_code of [null, undefined, 12, ' ', 'A', 'AB123', 'ABCDE']) {
    assert.equal(categorySkuCode({ ...rows[2], sku_code }), null)
  }
  assert.equal(categorySkuCode({ name: 'Rings' }), null)
  assert.equal(categorySkuCode({ sku_code: 'ABCD' }), 'ABCD')
})

test('the list preserves uppercase labels, keyboard help and six-column empty results', () => {
  const table = CategoriesTable({ categories: rows })
  const badges = findAll(table, node => node.type === 'Badge' && node.props.label)
  assert.deepEqual(badges.map(node => node.props.label), ['RG', 'RG', 'Not configured'])
  assert.equal(findAll(table, node => node.type === 'Trigger')[0].props.children.props.tabIndex, 0)
  assert.equal(findAll(table, node => node.type === 'Actions').length, 3)
  const empty = CategoriesTable({ categories: [], query: 'none' })
  assert.equal(findAll(empty, node => node.props?.colSpan === 6).length, 1)
})
