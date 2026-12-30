import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

interface ProfileFormActionsProps {
  label: string
  busy: boolean
  changed: boolean
  readUnavailable: boolean
  onDiscard: () => void
}

export function ProfileFormActions({
  label,
  busy,
  changed,
  readUnavailable,
  onDiscard,
}: ProfileFormActionsProps) {
  return (
    <div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
      <Button type='submit' disabled={busy || !changed || readUnavailable} aria-busy={busy}>
        {busy && <Spinner aria-hidden='true' />}
        {busy ? 'Saving…' : label}
      </Button>
      {changed && (
        <Button type='button' variant='outline' disabled={busy} onClick={onDiscard}>
          Discard changes
        </Button>
      )}
    </div>
  )
}
