import { Button } from '@/components/ui/button'

export function ReviewPagination({ label, page, pageSize, total, disabled = false, onPageChange }: {
  label: string
  page: number
  pageSize: number
  total: number
  disabled?: boolean
  onPageChange?: (page: number) => void
}) {
  const lastPage = Math.max(1, Math.ceil(total / pageSize))

  return (
    <nav aria-label={label} className='flex flex-wrap items-center justify-between gap-3'>
      <Button
        type='button'
        variant='outline'
        disabled={!onPageChange || disabled || page <= 1}
        onClick={() => onPageChange?.(Math.min(page - 1, lastPage))}
        className='rounded-none'
      >
        Previous
      </Button>

      <p role='status' className='text-sm'>Page {page} of {lastPage}</p>

      <Button
        type='button'
        variant='outline'
        disabled={!onPageChange || disabled || page >= lastPage}
        onClick={() => onPageChange?.(page + 1)}
        className='rounded-none'
      >
        Next
      </Button>
    </nav>
  )
}
