import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Field, FieldLabel, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ConfirmDialog } from '../confirm-dialog'
import { ApiError } from '@/lib/api/client'
import { useApiRequest } from '@/hooks/use-api-request'
import { formatServerMoney } from '@/lib/commerce/money'
import { formatKaratLabel } from '@/lib/products/product-options'
import { rateChange, wat, watInput, type Basis, type PricingRow } from '@/lib/pricing/gold-pricing'
import { goldRateSchema, rateFormSchema, type RateValues } from '@/lib/validations/gold-rates'
import { useStoreGoldPricing } from '@/stores/hooks/use-admin-gold-pricing'
import { useToast } from '@/stores/hooks/use-toast'
import type { components } from '@/types/api-schema'
import type { CatalogRate } from '@/types/catalog'

type Props = {
  row: PricingRow
  basis: Basis
  blocked: boolean
  saved: (message: string) => Promise<void>
  refresh: () => Promise<void>
}

export function RateEditor({ row, basis, blocked, saved, refresh }: Props) {
  const { open } = useStoreGoldPricing()
  const { toast } = useToast()
  const { execute, loading, error, clearError } = useApiRequest<CatalogRate, components['schemas']['ManualRateBody']>()
  const current = row[basis]
  const [revision, setRevision] = useState(current?.revision ?? null)
  const [review, setReview] = useState<RateValues | null>(null)
  const [discard, setDiscard] = useState(false)
  const [observed] = useState(() => watInput(Date.now()))
  const form = useForm<RateValues>({
    resolver: zodResolver(rateFormSchema),
    defaultValues: { rate: current?.rate ?? '', source_label: '', observed_at: observed },
  })

  const changed = (current?.revision ?? null) !== revision
  const conflict = error?.code === 'GOLD_RATE_CHANGED'
  const disabled = blocked || loading || !row.enabled
  const label = formatKaratLabel(row.karat) + ' ' + basis + ' rate'
  const effect = basis === 'selling'
    ? 'This changes live prices for this purity. Include workmanship and profit once in the rate.'
    : 'This records private cost only. Customer prices will stay the same.'

  function close() {
    if (loading) return
    if (form.formState.isDirty) setDiscard(true)
    else open(null)
  }

  async function confirm() {
    if (!review || disabled || changed || conflict) return

    try {
      const result = await execute('put', '/admin/gold-rates/' + row.karat, {
        ...review,
        basis,
        observed_at: review.observed_at + ':00+01:00',
        expected_revision: revision,
      })
      const value = goldRateSchema.safeParse(result.data)
      if (!value.success || value.data.karat !== row.karat || value.data.basis !== basis || !value.data.revision) {
        throw new Error('Unable to confirm the saved rate. Refresh to check.')
      }
      await saved(result.message || 'Gold rate saved.')
    } catch (failure) {
      setReview(null)
      if (failure instanceof ApiError) {
        let focus = true
        for (const name of ['rate', 'source_label', 'observed_at'] as const) {
          const message = failure.fieldErrors?.[name]?.[0]
          if (message) {
            form.setError(name, { message }, { shouldFocus: focus })
            focus = false
          }
        }
        if (failure.code === 'GOLD_RATE_CHANGED') await refresh().catch(() => undefined)
      }
      toast(failure instanceof Error ? failure.message : 'Unable to save this rate.', 'failure')
    }
  }

  return (
    <Sheet open onOpenChange={(show) => { if (!show) close() }}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>{current ? 'Edit' : 'Add'} {label}</SheetTitle>
          <SheetDescription>{effect}</SheetDescription>
        </SheetHeader>
        <form
          className='grid gap-5 px-4 pb-5 text-sm'
          onSubmit={form.handleSubmit((values) => setReview(values))}
          noValidate
        >
          {current && (
            <div className='grid gap-1 wrap-anywhere'>
              <p>Last saved · {formatServerMoney(current.rate)} per gram</p>
              <p>{current.source_label} · {wat(current.updated_at)}</p>
              {current.expires_at && <p>Saving manually removes the market expiry of {wat(current.expires_at)}.</p>}
            </div>
          )}
          {!row.enabled && <p role='alert'>This purity is disabled.</p>}
          {(changed || conflict || blocked) && (
            <div className='grid gap-2'>
              <p role='status'>{changed ? 'The saved rate changed. Check it against your draft.' : 'Refresh rates before saving.'}</p>
              {changed && !blocked ? (
                <Button type='button' variant='outline' onClick={() => {
                  setRevision(current?.revision ?? null)
                  clearError()
                  setReview(null)
                }}>
                  Keep draft and compare with latest
                </Button>
              ) : (
                <Button type='button' variant='outline' onClick={() => void refresh().catch(() => undefined)}>Refresh rates</Button>
              )}
            </div>
          )}
          {(['rate', 'source_label', 'observed_at'] as const).map((name) => (
            <Field key={name}>
              <FieldLabel htmlFor={name}>
                {name === 'rate' ? 'NGN per gram' : name === 'source_label' ? 'Private source' : 'Observed at (WAT)'}
              </FieldLabel>
              <Input
                id={name}
                type={name === 'observed_at' ? 'datetime-local' : 'text'}
                inputMode={name === 'rate' ? 'decimal' : undefined}
                disabled={loading}
                aria-invalid={!!form.formState.errors[name]}
                aria-describedby={name + '-error'}
                {...form.register(name)}
              />
              <FieldError id={name + '-error'}>{form.formState.errors[name]?.message}</FieldError>
            </Field>
          ))}
          <Button type='submit' disabled={disabled || changed || conflict}>Review rate</Button>
        </form>
        {review && !changed && (
          <ConfirmDialog
            isOpen
            title={'Save ' + label + '?'}
            description={[
              current ? 'Previous ' + formatServerMoney(current.rate) + '.' : 'First rate.',
              'New ' + formatServerMoney(review.rate) + ' per gram.',
              current ? rateChange(current.rate, review.rate) + '.' : '',
              effect,
              current?.expires_at ? 'This replaces the market rate with a manual rate without expiry.' : '',
            ].join(' ')}
            confirmText='Save rate'
            variant='default'
            isPending={disabled}
            onOpenChange={(show) => { if (!show && !loading) setReview(null) }}
            onConfirm={confirm}
          />
        )}
        <ConfirmDialog
          isOpen={discard}
          onOpenChange={setDiscard}
          title='Discard this draft?'
          description='Your unsaved changes will be lost.'
          confirmText='Discard'
          onConfirm={() => open(null)}
        />
      </SheetContent>
    </Sheet>
  )
}
