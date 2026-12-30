import { Button } from '@/components/ui/button'

interface PreferenceSelectionProps {
  count: number
  busy: boolean
  unavailable?: boolean
  onClear: () => void
}

export function PreferenceSelection({
  count,
  busy,
  unavailable = false,
  onClear,
}: PreferenceSelectionProps) {
  const collectionLabel = count === 1 ? 'collection is' : 'collections are'

  return (
    <div className='flex flex-wrap items-center justify-between gap-3 text-sm'>
      <span role='status'>
        {unavailable ? `${count} selected ${collectionLabel} no longer available.` : `${count} selected`}
      </span>
      <Button
        type='button'
        variant='link'
        disabled={busy || !count}
        onClick={onClear}
        className='h-auto whitespace-normal px-0'
      >
        {unavailable ? 'Remove unavailable collections' : 'Clear selection'}
      </Button>
    </div>
  )
}
