'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { useAdminAccess, useAdminGoldPurities, useAdminGoldRates } from '@/hooks/use-admin-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { estimatePayload } from '@/lib/pricing/estimate'
import { defaults, estimateForm, estimateSchema, type EstimateValues } from '@/lib/validations/pricing-calculator'
import { useToast } from '@/stores/hooks/use-toast'
import type { Estimate, EstimateBody } from '@/types/pricing-calculator'
import { GoldPricingLoading } from '../loading'
import { Costs, Scenario } from './scenario'
import { Summary } from './summary'
import { Supplier } from './supplier'

export function PricingCalculator() {
  const access = useAdminAccess()
  const admin = access.data?.data

  if (access.error) {
    return <ApiFeedback error message={access.error.message} onRetry={() => void access.mutate().catch(() => undefined)} />
  }
  if (!admin) return <GoldPricingLoading />
  if (admin.role !== 'super_admin') return <p role='status'>Only a super admin can use the pricing calculator.</p>
  return <CalculatorForm key={admin.id} />
}

function CalculatorForm() {
  const rates = useAdminGoldRates(true)
  const purities = useAdminGoldPurities(true)
  const { execute, loading } = useApiRequest<Estimate, EstimateBody>()
  const { toast } = useToast()
  const [result, setResult] = useState<Estimate | null>(null)
  const summary = useRef<HTMLElement>(null)
  const form = useForm<EstimateValues>({ resolver: zodResolver(estimateForm), defaultValues: defaults })
  const error = rates.error || purities.error
  const availableRates = rates.error ? [] : rates.data?.data ?? []
  const enabled = purities.error ? [] : purities.data?.data ?? []

  useEffect(() => {
    if (result) summary.current?.focus()
  }, [result])

  function refresh() {
    void Promise.allSettled([rates.mutate(), purities.mutate()])
  }

  function invalidate() {
    setResult(null)
  }

  const submit = form.handleSubmit(async (values) => {
    invalidate()
    if (values.source !== 'total' && !enabled.some((row) => row.is_active && row.karat === values.karat)) {
      form.setError('karat', { message: 'Select an enabled purity.' }, { shouldFocus: true })
      return
    }
    if (values.source === 'saved' && !availableRates.some((row) =>
      row.basis === 'supplier' && row.karat === values.karat && row.revision === values.supplier_revision
    )) {
      form.setError('supplier_revision', { message: 'Select the latest supplier rate.' }, { shouldFocus: true })
      return
    }

    try {
      const payload = estimatePayload(values)
      const response = await execute('post', '/admin/gold-pricing/estimate', payload)
      const parsed = estimateSchema.safeParse(response.data)
      if (!parsed.success || parsed.data.mode !== values.mode) {
        throw new Error('Unable to verify the estimate. Please calculate again.')
      }
      setResult(parsed.data)
      toast(response.message || 'Estimate calculated.', 'success')
    } catch (error) {
      if (error instanceof ApiError) {
        let first: keyof EstimateValues | undefined
        for (const field of Object.keys(defaults) as (keyof EstimateValues)[]) {
          const message = error.fieldErrors?.[field]?.[0]
          if (message) {
            first ??= field
            form.setError(field, { message })
          }
        }
        if (first) requestAnimationFrame(() => form.setFocus(first))
        if (error.status === 409 || error.code === 'GOLD_PURITY_DISABLED') refresh()
      }
      toast(error instanceof Error ? error.message : 'Unable to calculate this estimate.', 'failure')
    }
  })

  return (
    <div className='grid min-w-0 gap-6'>
      <Link href='/admin/gold-pricing' className='w-fit text-sm underline underline-offset-4'>
        Back to Gold pricing
      </Link>
      <AdminPageHeader
        title='Pricing calculator'
        description='Private estimates in naira. Calculations are never saved and do not change selling rates or products.'
      />
      {error && <ApiFeedback error message={error.message} onRetry={refresh} />}
      <div className='grid items-start gap-5 xl:grid-cols-5'>
        <FormProvider {...form}>
          <form
            className='min-w-0 xl:col-span-3'
            onSubmit={submit}
            onChange={invalidate}
            autoComplete='off'
            noValidate
          >
            <fieldset disabled={loading} className='grid min-w-0 gap-4'>
              <Scenario />
              <Supplier purities={enabled} rates={availableRates} />
              <Costs invalidate={invalidate} />
              <div className='flex flex-wrap gap-3'>
                <Button type='submit' disabled={loading}>
                  {loading ? 'Calculating…' : 'Calculate'}
                </Button>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => {
                    form.reset()
                    invalidate()
                  }}
                >
                  Reset
                </Button>
              </div>
            </fieldset>
          </form>
        </FormProvider>
        <aside
          ref={summary}
          tabIndex={-1}
          aria-label='Calculation result'
          aria-live='polite'
          className='min-w-0 scroll-mt-24 rounded-xl border bg-white p-5 focus-visible:ring-2 focus-visible:ring-primary xl:sticky xl:top-20 xl:col-span-2'
        >
          <Summary result={result} />
        </aside>
      </div>
    </div>
  )
}
