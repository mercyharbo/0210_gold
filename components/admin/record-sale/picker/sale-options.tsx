import { useState } from 'react'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useCatalogPrice } from '@/hooks/use-catalog-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { initialChoice, saleSelection } from '@/lib/admin/sale-selection'
import { formatServerMoney } from '@/lib/commerce/money'
import type { SaleProduct } from '@/lib/validations/sale-products'
import type { DraftLine } from '@/types/admin-sales'

type Options = {
  label: string
  value: string
  options: { value: string; label: string; disabled?: boolean }[]
  onChange: (value: string) => void
}

function OptionField({ label, value, options, onChange }: Options) {
  if (!options.length) return null

  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger size='md' aria-label={label} className='w-full min-w-0'>
          <SelectValue placeholder='Choose an option' />
        </SelectTrigger>
        <SelectContent position='popper'>
          {options.map((row) => (
            <SelectItem key={row.value} value={row.value} disabled={row.disabled}>
              {row.label}{row.disabled && ' · Unavailable'}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

function label(value: string) {
  return { label: value.charAt(0).toUpperCase() + value.slice(1), value }
}

export function SaleOptions({ product, onAdd }: { product: SaleProduct; onAdd: (line: DraftLine) => void }) {
  const [choice, setChoice] = useState(() => initialChoice(product))
  const selected = saleSelection(product, choice)
  const { variant, gold, maximum, remaining, limit, available, weightValid, quantityValid } = selected
  const grams = useDebouncedValue(selected.weight, 250)
  const ready = selected.selected && available && weightValid && grams === selected.weight
  const goldPricing = product.is_gold_karat_priced || product.uses_gold_options
  const preview = useCatalogPrice(product.slug, selected.karat || null, gold?.id, grams, ready && goldPricing)
  const current = goldPricing ? preview.data?.data : product.display_price
  const amount = current?.available && current.currency === 'NGN' && Number.isSafeInteger(current.amount)
    ? current.amount
    : null
  const price = variant?.price ?? (amount && amount > 0 ? String(amount) : null)
  const loading = goldPricing && preview.isValidating
  const valid = ready && price && quantityValid && !loading && !preview.error
  const supplier = product.availability_mode === 'supplier'

  return (
    <div className='flex flex-col gap-5'>
      <div className='flex flex-col gap-1 wrap-anywhere'>
        <h3 className='text-base font-semibold'>{product.name}</h3>
        <p className='text-muted-foreground'>{variant?.sku ?? product.sku}</p>
        <p>{supplier ? 'Supplier-backed' : 'Owned stock'}</p>
      </div>
      {product.variant_revision ? (
        <OptionField
          label='Variant'
          value={choice.variant}
          onChange={(variant) => setChoice({ ...choice, variant })}
          options={product.variants.map((row) => ({
            value: row.id,
            label: [row.size, row.color, row.sku].filter(Boolean).join(' · '),
            disabled: !row.available,
          }))}
        />
      ) : (
        <>
          {product.uses_gold_options ? (
            <OptionField
              label='Karat and weight'
              value={choice.gold}
              onChange={(gold) => setChoice({ ...choice, gold, weight: '' })}
              options={product.gold_options.map((row) => ({
                value: row.id,
                label: row.karat.toUpperCase() + ' · ' +
                  (row.max_weight_grams ? '1–' + row.max_weight_grams : Number(row.weight_grams)) + ' g',
                disabled: supplier ? !row.supplier_available : !row.available_stock,
              }))}
            />
          ) : (
            <OptionField
              label='Karat'
              value={choice.karat}
              onChange={(karat) => setChoice({ ...choice, karat })}
              options={product.gold_karats.map((value) => ({ value, label: value.toUpperCase() }))}
            />
          )}
          {maximum && (
            <Field data-invalid={!weightValid && !!choice.weight}>
              <FieldLabel htmlFor='sale-grams'>Weight per piece (g)</FieldLabel>
              <Input
                id='sale-grams'
                className='h-10'
                inputMode='decimal'
                placeholder={`1–${maximum} g`}
                aria-invalid={!weightValid}
                aria-describedby='weight-help'
                value={choice.weight}
                onChange={(event) => setChoice({ ...choice, weight: event.target.value })}
              />
              <p id='weight-help' className='text-xs'>Enter 1–{maximum} g with up to three decimal places.</p>
            </Field>
          )}
          {(['size', 'color'] as const).map((key) => (
            <OptionField
              key={key}
              label={key === 'size' ? 'Size' : 'Colour'}
              value={choice[key]}
              onChange={(value) => setChoice({ ...choice, [key]: value })}
              options={(key === 'size' ? product.sizes : product.colors).map(label)}
            />
          ))}
        </>
      )}
      <Field data-invalid={!quantityValid}>
        <FieldLabel htmlFor='sale-pieces'>Quantity in pieces</FieldLabel>
        <Input
          id='sale-pieces'
          inputMode='numeric'
          className='h-10'
          aria-invalid={!quantityValid}
          aria-describedby='quantity-info'
          value={choice.quantity}
          onChange={(event) => setChoice({ ...choice, quantity: event.target.value })}
        />
        <div id='quantity-info' className='text-xs'>
          {!available ? 'This selection is unavailable.' : remaining !== null && `${remaining} available`}
          {available && !quantityValid && <FieldError>Enter a whole quantity from 1 to {limit}.</FieldError>}
        </div>
      </Field>
      <ApiFeedback error message={preview.error?.message} onRetry={() => void preview.mutate().catch(() => undefined)} />
      <div role='status' className='flex flex-wrap justify-between gap-2 rounded-lg bg-muted p-3'>
        <span>Website unit price</span>
        <strong>{!ready ? '—' : loading ? 'Checking…' : formatServerMoney(price)}</strong>
      </div>
      <Button
        type='button'
        className='h-10'
        disabled={!valid}
        onClick={() => { if (valid && price) onAdd(selected.draft(price)) }}
      >
        Add to sale
      </Button>
    </div>
  )
}
