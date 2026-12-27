import { useFormContext, useWatch } from 'react-hook-form'
import { formatServerMoney } from '@/lib/commerce/money'
import { wat } from '@/lib/pricing/gold-pricing'
import { formatKaratLabel } from '@/lib/products/product-options'
import type { EstimateValues } from '@/lib/validations/pricing-calculator'
import type { CatalogPurity, CatalogRate } from '@/types/catalog'
import { Field } from './fields'

export function Supplier({ purities, rates }: { purities: CatalogPurity[], rates: CatalogRate[] }) {
  const { register, control } = useFormContext<EstimateValues>()
  const [source, karat, included, revision] = useWatch({
    control, name: ['source', 'karat', 'workmanship_included', 'supplier_revision'],
  })
  const enabled = purities.filter((item) => item.is_active)
  const saved = rates.find((row) => row.karat === karat && row.basis === 'supplier')

  return (
    <section className='grid gap-4 rounded-xl border bg-white p-4 sm:p-5'>
      <h2 className='font-semibold'>Supplier cost</h2>
      <Field
        name='source'
        label='Cost source'
        options={[
          ['total', 'Supplier total'],
          ['saved', 'Weight × saved supplier rate'],
          ['manual', 'Weight × manual supplier rate'],
        ]}
      />
      {source === 'total' ? (
        <Field name='supplier_cost' label='Total quoted (₦)' />
      ) : (
        <>
          <div className='grid gap-4 sm:grid-cols-2'>
            <Field
              name='karat'
              label='Gold purity'
              options={[['', 'Select purity'], ...enabled.map(({ karat }): [string, string] => [karat, formatKaratLabel(karat)])]}
            />
            <Field name='weight_grams' label='Gold weight (g)' />
          </div>
          {source === 'manual' ? (
            <Field name='supplier_rate' label='Supplier rate for this purity (₦/g)' />
          ) : (
            <div key={saved?.revision ?? karat} className='grid gap-2'>
              <Field
                name='supplier_revision'
                label='Saved supplier rate'
                options={saved?.revision ? [
                  ['', 'Review and select rate'], [saved.revision, formatServerMoney(saved.rate) + ' per gram'],
                ] : [['', karat ? 'No saved rate. Use a manual rate.' : 'Select a purity first']]}
              />
              {saved && (
                <p className='text-sm text-gray-600'>
                  Observed {wat(saved.observed_at)}. {saved.expires_at && 'Expires ' + wat(saved.expires_at) + '.'}
                </p>
              )}
              {revision && revision !== saved?.revision && <p role='alert'>Review the rate for this purity again.</p>}
            </div>
          )}
        </>
      )}
      <label className='flex items-start gap-2 text-sm'>
        <input type='checkbox' className='size-5 shrink-0 accent-primary' {...register('workmanship_included')} />
        Workmanship is included in the supplier cost
      </label>
      {!included && <Field name='workmanship' label='Separate workmanship (₦)' />}
    </section>
  )
}
