'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAdminGoldRates } from '@/hooks/use-admin-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { useToast } from '@/stores/hooks/use-toast'
import { goldRatesFormSchema, type GoldRatesFormValues } from '@/lib/validations/gold-rates'
import { affectedCatalogKey } from '@/lib/catalog/cache'
import { ApiError } from '@/lib/api/client'
import type { CatalogRate } from '@/types/catalog'
import type { components } from '@/types/api-schema'

export function AdminGoldRates() {
  const { data, error, isLoading, mutate } = useAdminGoldRates()
  const restricted = error && [401, 403].includes(error.status)

  return (
    <section className='grid gap-5 border-t border-border py-6 @2xl:grid-cols-3'>
      <div className='flex flex-col gap-2'>
        <h2 className='text-base font-semibold'>Supplier gold rates</h2>
        <p className='text-sm leading-6 text-foreground/75'>Saving changes updates live product pricing.</p>
      </div>
      <div className='flex min-w-0 flex-col gap-5 @2xl:col-span-2'>
        {error && <ApiFeedback error message={error.message} onRetry={() => { void mutate().catch(() => undefined) }} />}
        {isLoading && !data && <GoldRatesLoading />}
        {data && !restricted && <GoldRateForm rates={data.data ?? []} />}
      </div>
    </section>
  )
}

export function GoldRatesLoading() {
  return <div role='status' aria-label='Loading supplier rates' aria-busy='true' className='flex w-full max-w-xl flex-col gap-4'><span className='sr-only'>Loading supplier rates</span>{[0, 1, 2].map((key) => <Skeleton aria-hidden='true' key={key} className='h-16 w-full motion-reduce:animate-none' />)}</div>
}

function rateValues(rates: CatalogRate[]): GoldRatesFormValues {
  return {
    '18k': rates.find((row) => row.karat === '18k')?.rate ?? '',
    '22k': rates.find((row) => row.karat === '22k')?.rate ?? '',
    '24k': rates.find((row) => row.karat === '24k')?.rate ?? '',
  }
}

function GoldRateForm({ rates }: { rates: CatalogRate[] }) {
  const form = useForm<GoldRatesFormValues>({ resolver: zodResolver(goldRatesFormSchema), defaultValues: rateValues(rates) })
  const { execute, loading } = useApiRequest<CatalogRate[], components['schemas']['RateBody']>()
  const { mutate, cache } = useSWRConfig()
  const { toast } = useToast()

  const submit = form.handleSubmit(async (values) => {
    let saved
    try {
      saved = await execute('put', '/admin/gold-rates', { rates: Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '')) })
      if (!saved.data) {
        throw new Error('Supplier rate confirmation is unavailable.')
      }
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors) {
        let focused = false
        for (const karat of ['18k', '22k', '24k'] as const) {
          const message = error.fieldErrors[`rates.${karat}`]?.[0]
          if (message) {
            form.setError(karat, { message }, { shouldFocus: !focused })
            focused = true
          }
        }
        if (!focused) form.setError('root', { message: Object.values(error.fieldErrors).flat().join(' ') })
      }
      toast(error instanceof Error ? error.message : 'Unable to save supplier rates.', 'failure')
      return
    }
    form.reset(rateValues(saved.data))
    toast(saved.message || 'Supplier rates saved.', 'success')
    try {
      await mutate('/api/admin/gold-rates', saved, false)
      await mutate((key) => affectedCatalogKey(key, 'gold-rates'))
      if ([...cache.keys()].some((key) => affectedCatalogKey(key, 'gold-rates') && cache.get(key)?.error)) {
        throw new Error('Refresh failed')
      }
    } catch {
      toast('Rates were saved, but refreshing prices failed. Refresh the affected views.', 'warning')
    }
  })

  return (
    <form onSubmit={submit} className='flex w-full flex-col gap-5'>
      <p className='text-sm leading-6 text-foreground/75'>
        Leave a rate blank to remove it. Active products must keep their required rates.
      </p>
      {(['18k', '22k', '24k'] as const).map((karat) => (
        <Field key={karat} data-invalid={Boolean(form.formState.errors[karat])}>
          <FieldLabel htmlFor={`rate-${karat}`}>{karat} (₦ per gram)</FieldLabel>
          <Input
            id={`rate-${karat}`}
            inputMode='decimal'
            disabled={loading}
            {...form.register(karat)}
            aria-invalid={Boolean(form.formState.errors[karat])}
            className='h-11 rounded-md'
          />
          <FieldError>{form.formState.errors[karat]?.message}</FieldError>
          {rates.find((row) => row.karat === karat)?.updated_at && <p className='text-xs'>Updated {new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' }).format(new Date(rates.find((row) => row.karat === karat)!.updated_at))}</p>}
        </Field>
      ))}
      <FieldError>{form.formState.errors.root?.message}</FieldError>
      <Button type='submit' disabled={loading || form.formState.isSubmitting} className='h-11 self-end rounded-md'>
        {loading ? 'Saving rates…' : 'Save supplier rates'}
      </Button>
    </form>
  )
}
