import { useState, type FormEvent } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useApiRequest } from '@/hooks/use-api-request'
import { deliveryTerms } from '@/lib/admin/settings'
import { formatServerMoney } from '@/lib/commerce/money'
import {
  deliveryExampleSchema, deliveryTermsSchema, positiveAmount,
  type DeliveryTerms, type SettingsValues,
} from '@/lib/validations/admin-settings'
import { useToast } from '@/stores/hooks/use-toast'
import type { DeliveryExample, DeliveryPreview } from '@/types/admin-settings'

export function PreviewPanel() {
  const { control } = useFormContext<SettingsValues>()
  const [delivery_mode, local_shipping_fee, free_shipping_threshold] = useWatch({
    control, name: ['delivery_mode', 'local_shipping_fee', 'free_shipping_threshold'],
  })
  const terms = deliveryTerms({ delivery_mode, local_shipping_fee, free_shipping_threshold })

  return (
    <section className='grid gap-3 rounded-xl border p-4'>
      <h2 className='font-semibold'>Delivery preview</h2>
      <p className='text-sm text-gray-600'>Check the current form values before saving. This won’t create an order.</p>
      <Preview key={JSON.stringify(terms)} terms={terms} />
    </section>
  )
}

function Preview({ terms }: { terms: DeliveryTerms }) {
  const { execute, loading } = useApiRequest<DeliveryExample, DeliveryPreview>()
  const { toast } = useToast()
  const [subtotal, setSubtotal] = useState('')
  const [result, setResult] = useState<DeliveryExample | null>(null)
  const [error, setError] = useState('')
  const ready = deliveryTermsSchema.safeParse(terms).success

  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ready || loading) return
    setResult(null)
    const parsed = positiveAmount.safeParse(subtotal)
    if (!parsed.success) {
      setError(parsed.error.issues[0].message)
      event.currentTarget.querySelector('input')?.focus()
      return
    }
    try {
      const response = await execute('post', '/admin/settings/delivery-preview', { ...terms, subtotal })
      const verified = deliveryExampleSchema.safeParse(response.data)
      if (!verified.success) throw new Error('Could not verify the delivery preview.')
      setResult(verified.data)
      toast(response.message || 'Delivery preview calculated.', 'success')
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to preview delivery.', 'failure')
    }
  }

  return (
    <form onSubmit={calculate} className='grid gap-3' autoComplete='off'>
      <label htmlFor='preview-subtotal' className='text-sm font-medium'>Sample subtotal (₦)</label>
      <div className='flex flex-col gap-3 @xl:flex-row'>
        <Input
          id='preview-subtotal'
          inputMode='decimal'
          aria-invalid={!!error}
          aria-describedby={error ? 'subtotal-error' : undefined}
          disabled={loading}
          value={subtotal}
          onChange={(event) => {
            setSubtotal(event.target.value)
            setError('')
            setResult(null)
          }}
        />
        <Button type='submit' variant='outline' disabled={!ready || loading}>
          {loading ? 'Calculating…' : 'Preview delivery'}
        </Button>
      </div>
      {error && <p id='subtotal-error' role='alert' className='text-sm text-red-700'>{error}</p>}
      {!ready && <p className='text-sm'>Enter valid delivery amounts above to preview.</p>}
      {result && (
        <dl aria-live='polite' className='grid gap-3 text-sm @xl:grid-cols-2'>
          <div><dt>Delivery charge</dt><dd>{formatServerMoney(result.delivery)}</dd></div>
          <div><dt>Order total</dt><dd className='font-semibold'>{formatServerMoney(result.total)}</dd></div>
        </dl>
      )}
    </form>
  )
}
