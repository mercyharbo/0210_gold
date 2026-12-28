import test from 'node:test'
import assert from 'node:assert/strict'
import { sourceLoader } from './helpers/load-typescript.mjs'
import { findAll } from './helpers/admin-ui-harness.mjs'

const find = (tree, type) => findAll(tree, child => child.type === type)[0].props

test('calendar preserves local day, closes on selection and clears without submitting the form', () => {
  const changes = []
  const load = sourceLoader({
    react: { useState: () => [false, value => changes.push(value)] },
    '@/components/ui/calendar': { Calendar: 'Calendar' },
    '@/components/ui/popover': { Popover: 'Popover', PopoverTrigger: 'Trigger', PopoverContent: 'Content' },
    '@/components/ui/button': { Button: 'Button' },
  })
  const { DatePicker } = load('components/ui/date-picker.tsx')
  const render = value => DatePicker({ value, id: 'date', label: 'Start date', onChange: day => changes.push(day) })
  const tree = render('2024-02-29')
  const calendar = find(tree, 'Calendar')
  assert.equal(calendar.selected.getDate(), 29)
  assert.equal(calendar.defaultMonth.getMonth(), 1)
  assert.equal(calendar.autoFocus, true)
  assert.equal(find(tree, 'Button')['aria-label'], 'Start date, 29 Feb 2024')
  calendar.onSelect(new Date(2026, 11, 31))
  assert.deepEqual(changes, ['2026-12-31', false])
  const buttons = findAll(tree, node => node.type === 'Button')
  assert.ok(buttons.every(node => node.props.type === 'button'))
  buttons.at(-1).props.onClick()
  assert.deepEqual(changes.slice(-2), ['', false])
  assert.equal(find(render(''), 'Calendar').selected, undefined)
})

test('rate editor updates the WAT day and time independently and keeps partial values editable', () => {
  let value = '2026-12-28T23:57'
  const load = sourceLoader({
    'react-hook-form': { useController: () => ({ field: { value, onChange: next => { value = next } }, fieldState: {} }) },
    '@/components/ui/input': { Input: 'Input' },
    '@/components/ui/date-picker': { DatePicker: 'DatePicker' },
    '@/components/ui/field': { Field: 'Field', FieldLabel: 'Label', FieldError: 'Error' },
  })
  const { ObservedAtField } = load('components/admin/gold-pricing/observed-at-field.tsx')
  const render = () => ObservedAtField({ disabled: false })
  find(render(), 'DatePicker').onChange('2026-12-29')
  assert.equal(value, '2026-12-29T23:57')
  find(render(), 'Input').onChange({ target: { value: '00:01' } })
  assert.equal(value, '2026-12-29T00:01')
  find(render(), 'DatePicker').onChange('')
  assert.equal(find(render(), 'Input').value, '00:01')
  find(render(), 'DatePicker').onChange('2026-12-01')
  assert.equal(value, '2026-12-01T00:01')
})

test('range fields retain the opposite endpoint and link invalid dates to their explanation', () => {
  const load = sourceLoader({
    react: { useId: () => 'range' },
    '@/components/ui/date-picker': { DatePicker: 'DatePicker' },
    '@/components/ui/field': { Field: 'Field', FieldLabel: 'Label' },
  })
  const { DateRangeFields } = load('components/admin/date-range-fields.tsx')
  let dates = { date_from: '2026-12-01', date_to: '2026-11-30' }
  const tree = DateRangeFields({ dates, error: 'Invalid dates', onChange: next => { dates = next } })
  const pickers = findAll(tree, child => child.type === 'DatePicker')
  assert.equal(pickers.length, 2)
  assert.equal(pickers[1].props.describedBy, find(tree, 'p').id)
  pickers[1].props.onChange('2026-12-10')
  assert.deepEqual(dates, { date_from: '2026-12-01', date_to: '2026-12-10' })
})
