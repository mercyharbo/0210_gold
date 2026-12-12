import type { LucideIcon } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

type Props = {
  label: string
  value?: string
  icon: LucideIcon
  className?: string
}

export function CustomerMetric({ label, value, icon: Icon, className }: Props) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs @xl:p-5',
        className,
      )}
    >
      <dt className='flex items-center justify-between gap-2 text-sm text-card-foreground/80'>
        {label}
        <Icon aria-hidden='true' className='hidden size-5 shrink-0 text-primary @md:block' />
      </dt>
      <dd className='text-2xl font-semibold text-card-foreground tabular-nums wrap-anywhere @4xl:text-3xl'>
        {value ?? <Skeleton className='h-8 w-16 motion-reduce:animate-none' />}
      </dd>
    </div>
  )
}
