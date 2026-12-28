'use client'

import { useState } from 'react'
import { FormProvider, useForm, type FieldPath } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { describeUpdate, milestoneBody, references, titles, type Draft } from '@/lib/admin/procurement'
import { procurementSchema, type Action, type Procurement, type Update } from '@/lib/validations/procurement'
import { useToast } from '@/stores/hooks/use-toast'
import { InspectionLine } from './inspection-line'
import { MilestoneFields } from './milestone-fields'

type Props = {
  report: Procurement
  action: Action
  disabled: boolean
  refresh: (saved?: Procurement) => Promise<void>
}

type Review = { body: Update; key: string; uncertain?: boolean }

function fieldName(key: string, action: Action): FieldPath<Draft> | null {
  const name = key.replace(/^body\./, '').replace(new RegExp('^' + action + '\\.'), '')
  if (action !== 'inspect' && name === references[action][0]) return 'reference'
  if (name === 'amount' || name === 'currency' || name === 'note' || name === 'lines') return name
  if (/^lines\.\d+\.pieces\.\d+\.(weight_grams|karat|design_matches)$/.test(name)) return name as FieldPath<Draft>
  return null
}

export function ProcurementForm({ report, action, disabled, refresh }: Props) {
  const form = useForm<Draft>({
    defaultValues: {
      reference: '', currency: '', amount: '', note: '',
      lines: report.lines.map(() => ({ pieces: [] })),
    },
  })
  const { execute, loading } = useApiRequest<Procurement, Update>()
  const { toast } = useToast()
  const [review, setReview] = useState<Review | null>(null)
  const { errors } = form.formState
  const inspecting = action === 'inspect'
  const title = report.status === 'on_hold' ? 'Repeat inspection' : titles[action]

  function prepare(values: Draft) {
    if (disabled || review || loading) return
    setReview({ body: milestoneBody(action, values, report), key: crypto.randomUUID() })
  }

  async function save() {
    if (!review || loading || disabled) return
    let result
    try {
      result = await execute('post', `/api/admin/procurement/${report.order_id}`, review.body, {
        headers: { 'Idempotency-Key': review.key },
      })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Unable to record supplier progress.', 'failure')
      if (!(error instanceof ApiError) || !error.status || error.status >= 500 || error.status === 408) {
        setReview({ ...review, uncertain: true })
        return
      }
      setReview(null)
      let first: FieldPath<Draft> | undefined
      for (const [key, messages] of Object.entries(error.fieldErrors ?? {})) {
        const field = fieldName(key, action)
        if (!field || !messages[0]) continue
        form.setError(field, { type: 'server', message: messages[0] })
        first ??= field === 'lines' ? 'note' : field
      }
      if (first) requestAnimationFrame(() => form.setFocus(first))
      if ([401, 403, 409].includes(error.status)) await refresh().catch(() => undefined)
      return
    }

    const parsed = procurementSchema.safeParse(result.data)
    if (!parsed.success || parsed.data.order_id !== report.order_id ||
      parsed.data.history.length <= report.history.length) {
      setReview({ ...review, uncertain: true })
      toast('Check the supplier history before retrying. The response could not be verified.', 'warning')
      await refresh().catch(() => undefined)
      return
    }

    toast(result.message || 'Supplier progress recorded.', 'success')
    try {
      await refresh(parsed.data)
    } catch {
      toast('Supplier progress saved. Refresh to see the latest order information.', 'warning')
    }
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(prepare)} className='flex min-w-0 flex-col gap-5 rounded-lg border p-5'>
        <h2 className='text-lg font-semibold'>{title}</h2>
        <fieldset disabled={disabled || Boolean(review)} className='flex min-w-0 flex-col gap-4'>
          {inspecting ? (
            <>
              <p className='text-sm'>
                Add each piece you received. Leave missing pieces out. Differences in quantity, condition, design,
                weight or purity put dispatch on hold.
              </p>
              {report.lines.map((line, index) => (
                <InspectionLine key={line.position} line={line} index={index} />
              ))}
              {errors.lines?.message && <FieldError>{errors.lines.message}</FieldError>}
              <Field>
                <FieldLabel htmlFor='note'>Inspection notes</FieldLabel>
                <Textarea
                  id='note'
                  maxLength={500}
                  aria-invalid={Boolean(errors.note)}
                  aria-describedby={errors.note && 'note-error'}
                  {...form.register('note', { validate: value => Boolean(value.trim()) || 'Describe the checks or discrepancies.' })}
                />
                {errors.note && <FieldError id='note-error'>{errors.note.message}</FieldError>}
              </Field>
            </>
          ) : <MilestoneFields action={action} />}
        </fieldset>

        {review ? (
          <div className='flex flex-col gap-4 border-t pt-4'>
            <div role='status' className='flex flex-col gap-2 text-sm wrap-anywhere'>
              <p>{describeUpdate(review.body)}</p>
              {review.body.action === 'inspect' && review.body.lines.map((line, index) => (
                <p key={line.position}>
                  Line {line.position + 1} · {line.pieces.length} of {report.lines[index].quantity} received
                  {line.pieces.length !== report.lines[index].quantity && ' · Quantity mismatch, dispatch will be held'}
                </p>
              ))}
              <p>{review.uncertain ? 'Save unconfirmed. Retry the same entry or refresh the history.' : 'Confirm this permanent history entry.'}</p>
            </div>
            <div className='flex flex-wrap gap-3'>
              {!review.uncertain && (
                <Button type='button' variant='outline' disabled={loading} onClick={() => setReview(null)}>Edit</Button>
              )}
              <Button type='button' disabled={loading || disabled} onClick={() => void save()}>
                {loading ? 'Saving…' : review.uncertain ? 'Retry update' : 'Confirm and save'}
              </Button>
            </div>
          </div>
        ) : <Button type='submit' className='h-10 self-start' disabled={disabled}>Review update</Button>}
      </form>
    </FormProvider>
  )
}
