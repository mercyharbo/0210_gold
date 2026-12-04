import { cn } from '@/lib/utils'

type StatusBadgeProps = {
  status: string
  label?: string
  tone?: 'success' | 'warning' | 'destructive' | 'primary' | 'neutral'
  className?: string
}

function formatStatusText(status: string): string {
  if (!status) return ''
  return status
    .toLowerCase()
    .replaceAll('_', ' ')
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function getStatusStyles(status: string): string {
  const normalized = (status || '').toLowerCase()

  switch (normalized) {
    case 'featured':
      return 'bg-primary/10 text-primary border-primary/20'

    case 'delivered':
    case 'approved':
    case 'paid':
    case 'active':
    case 'completed':
    case 'published':
      return 'bg-success/10 text-success border-success/30'

    case 'pending':
    case 'sourcing':
    case 'awaiting':
    case 'awaiting_payment':
    case 'payment_review':
    case 'unfulfilled':
    case 'initiating':
    case 'unknown':
      return 'bg-warning/10 text-warning border-warning/30'

    case 'shipped':
    case 'processing':
    case 'in transit':
      return 'bg-primary/10 text-primary border-primary/20'

    case 'cancelled':
    case 'failed':
    case 'draft':
    case 'inactive':
    case 'rejected':
    case 'expired':
      return 'bg-destructive/10 text-destructive border-destructive/30'

    default:
      return 'bg-gray-100 text-gray-800 border-gray-300'
  }
}

export function StatusBadge({ status, label, tone, className }: StatusBadgeProps) {
  const formattedText = label ?? formatStatusText(status)
  const colorStyles = tone ? {
    success: 'bg-success/10 text-success border-success/30',
    warning: 'bg-warning/10 text-warning border-warning/30',
    destructive: 'bg-destructive/10 text-destructive border-destructive/30',
    primary: 'bg-primary/10 text-primary border-primary/20',
    neutral: 'bg-gray-100 text-gray-800 border-gray-300',
  }[tone] : getStatusStyles(status)

  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center justify-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-normal wrap-anywhere',
        colorStyles,
        className,
      )}
    >
      {formattedText}
    </span>
  )
}
