import { useFormContext, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { expenses, type EstimateValues } from '@/lib/validations/pricing-calculator'
import { Field } from './fields'

export function Scenario() {
  const { control } = useFormContext<EstimateValues>()
  const [mode, discountType] = useWatch({ control, name: ['mode', 'discountType'] })

  return (
    <section className='grid gap-4 rounded-xl border bg-white p-4 sm:p-5'>
      <Field
        name='mode'
        label='What would you like to calculate?'
        options={[
          ['selling', 'Set a selling price'],
          ['profit', 'Check profit at a price'],
          ['discount', 'Test a discount'],
        ]}
      />
      {mode !== 'selling' && <Field name='selling_price' label='Original selling price (₦)' whole />}
      {mode === 'discount' && (
        <div className='grid gap-4 sm:grid-cols-2'>
          <Field name='discountType' label='Discount type' options={[['percent', 'Percentage'], ['amount', 'Fixed amount']]} />
          {discountType === 'percent' ? (
            <Field name='discount_percent' label='Discount (%)' />
          ) : (
            <Field name='discount_amount' label='Discount (₦)' whole />
          )}
        </div>
      )}
    </section>
  )
}

export function Costs({ invalidate }: { invalidate: () => void }) {
  const { setValue } = useFormContext<EstimateValues>()

  return (
    <>
      <section className='grid gap-4 rounded-xl border bg-white p-4 sm:p-5'>
        <h2 className='font-semibold'>Order expenses (₦)</h2>
        <p className='text-sm text-gray-600'>
          Include each expense once. Enter actual delivery cost. Shipping income is excluded. Blank expenses count as zero.
        </p>
        <div className='grid gap-4 sm:grid-cols-2'>
          {Object.entries(expenses).map(([key, label]) => (
            <Field key={key} name={key as keyof typeof expenses} label={label} />
          ))}
        </div>
      </section>
      <section className='grid gap-4 rounded-xl border bg-white p-4 sm:p-5'>
        <h2 className='font-semibold'>Payment fee and target</h2>
        <p className='text-sm text-gray-600'>
          Enter your provider’s fees if applicable. Blank fees count as zero. Leave the combined cap blank for no limit.
        </p>
        <div className='grid gap-4 sm:grid-cols-2'>
          <Field name='payment_fee_percent' label='Fee (%)' />
          <Field name='payment_fee_fixed' label='Fixed fee (₦)' />
          <Field name='payment_fee_cap' label='Combined fee cap (₦)' />
          <Field name='target_contribution_percent' label='Target contribution (%)' />
        </div>
        <div className='flex flex-wrap gap-2' role='group' aria-label='Target contribution presets'>
          {['0', '5', '10', '15', '20'].map((value) => (
            <Button
              key={value}
              type='button'
              variant='outline'
              size='sm'
              onClick={() => {
                invalidate()
                setValue('target_contribution_percent', value, { shouldValidate: true })
              }}
            >
              {value}%
            </Button>
          ))}
        </div>
        <p className='text-sm text-gray-600'>
          The target is the share of the final price left after entered costs and fees. A 10% target differs from a 10% markup on cost.
        </p>
      </section>
    </>
  )
}
