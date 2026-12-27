import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const ui = {
  button: ['Button'],
  sheet: ['Sheet', 'SheetContent', 'SheetFooter', 'SheetHeader', 'SheetTitle'],
  tabs: ['Tabs', 'TabsContent', 'TabsList', 'TabsTrigger'],
  field: ['Field', 'FieldError', 'FieldGroup', 'FieldLabel'],
  select: ['Select', 'SelectContent', 'SelectItem', 'SelectTrigger', 'SelectValue'],
  input: ['Input'], textarea: ['Textarea'], switch: ['Switch'],
}

test('active stays in a horizontal field, changes both ways and disables during a save', () => {
  const values = { is_active: false, kind: 'care', content_markdown: '' }
  const load = sourceLoader({
    ...Object.fromEntries(Object.entries(ui).map(([file, names]) => [
      '@/components/ui/' + file, Object.fromEntries(names.map((name) => [name, name])),
    ])),
    react: { useState: (value) => [value, () => {}] },
    'react-hook-form': {
      useForm: () => ({
        formState: { errors: {} }, register: () => ({}), handleSubmit: (fn) => fn,
        setValue: (name, value) => { values[name] = value },
      }),
      useWatch: ({ name }) => values[name],
    },
    '@/lib/api/client': { ApiError: Error },
    './product-guide-preview': { ProductGuidePreview: 'Preview' },
  })
  const { ProductGuideForm } = load('components/admin/product-guides/product-guide-form.tsx')
  const render = (loading = false) => ProductGuideForm({ open: true, loading, guide: null })
  const control = (tree) => findAll(tree, (node) => node.type === 'Switch')[0]
  const tree = render()
  const row = findAll(tree, (node) => node.type === 'Field' && control(node))[0]
  assert.equal(row.props.orientation, 'horizontal')
  assert.equal(control(tree).props.checked, false)
  control(tree).props.onCheckedChange(true)
  assert.equal(control(render()).props.checked, true)
  control(render()).props.onCheckedChange(false)
  assert.equal(control(render()).props.checked, false)
  assert.equal(control(render(true)).props.disabled, true)
  const fields = findAll(tree, (node) => ['Input', 'SelectTrigger', 'TabsList', 'Button'].includes(node.type))
  assert.equal(fields.length, 5)
  for (const item of fields) assert.match(item.props.className, /\bh-10\b/)
  assert.match(findAll(tree, (node) => node.type === 'Textarea')[0].props.className, /min-h-64/)
})

test('admin select triggers consistently opt into medium sizing', () => {
  for (const file of readdirSync('components/admin', { recursive: true })) {
    if (!file.endsWith('.tsx')) continue
    const source = readFileSync('components/admin/' + file, 'utf8')
    for (const [trigger] of source.matchAll(/<SelectTrigger\b[^>]*>/g)) {
      assert.match(trigger, /size=['"]md['"]/, file)
    }
  }
})
