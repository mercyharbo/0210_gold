import { HeartHandshake, Repeat2, UserPlus, Users } from 'lucide-react'
import { ApiFeedback } from '@/components/ui/api-feedback'
import type { CustomerMetrics } from '@/types/admin-customers'
import { CustomerMetric } from './customer-metric'

const measures = [
  ['total_customers', 'Total customers', Users],
  ['new_customers', 'New in 30 days', UserPlus],
  ['paying_customers', 'Paying customers', HeartHandshake],
  ['repeat_buyers', 'Repeat buyers', Repeat2],
] as const

type Props = {
  metrics?: CustomerMetrics
  busy: boolean
  error?: string
  onRetry: () => void
}

export function DirectoryMetrics({ metrics, error, busy, onRetry }: Props) {
  return (
    <section aria-label='All customer accounts' aria-busy={busy} className='flex flex-col gap-3'>
      <p className='text-sm text-muted-foreground'>
        Across all customer accounts. Repeat buyers have at least two purchases.
      </p>
      {error && metrics && <p className='text-sm'>These counts may be out of date.</p>}
      <ApiFeedback error message={error} onRetry={onRetry} isRetrying={busy} />
      {(metrics || !error) && (
        <dl className='grid grid-cols-2 gap-4 @4xl:grid-cols-4'>
          {measures.map(([key, label, icon]) => (
            <CustomerMetric
              key={key}
              label={label}
              icon={icon}
              value={metrics?.[key].toLocaleString('en-NG')}
            />
          ))}
        </dl>
      )}
    </section>
  )
}
