import { ApiFeedback } from '@/components/ui/api-feedback'
import { Skeleton } from '@/components/ui/skeleton'
import type { CustomerMetrics } from '@/types/admin-customers'

const measures = [
  ['total_customers', 'Total customers'],
  ['new_customers', 'New in 30 days'],
  ['paying_customers', 'Paying customers'],
  ['repeat_buyers', 'Repeat buyers'],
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
      {error && metrics && <p className='text-sm'>These counts may be out of date.</p>}
      <ApiFeedback error message={error} onRetry={onRetry} isRetrying={busy} />
      {(metrics || !error) && (
        <dl className='grid grid-cols-2 gap-y-5 rounded-xl bg-muted/60 py-5 @2xl:grid-cols-4'>
          {measures.map(([key, label]) => (
            <div key={key} className='flex min-w-0 flex-col gap-2 px-3 @sm:px-5'>
              <dt className='text-sm text-foreground/75'>{label}</dt>
              <dd className='text-2xl font-semibold tabular-nums wrap-anywhere @2xl:text-3xl'>
                {metrics ? metrics[key].toLocaleString('en-NG') : (
                  <Skeleton className='h-8 w-16 bg-foreground/10 motion-reduce:animate-none' />
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
