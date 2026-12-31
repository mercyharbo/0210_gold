import type { ApiError } from '@/lib/api/client'

type Props = {
  error: ApiError | null
  seconds: number
  readyMessage?: string
}

export function LoginFeedback({ error, seconds, readyMessage = 'You can try signing in again.' }: Props) {
  if (!error) return null
  if (error.retryAt && seconds === 0) {
    return <p role='status' className='text-sm'>{readyMessage}</p>
  }

  const minutes = Math.floor(seconds / 60)
  const time = minutes + ':' + String(seconds % 60).padStart(2, '0')
  const securityCheck = ['CSRF_REJECTED', 'CSRF_UNAVAILABLE', 'INVALID_ORIGIN'].includes(error.code)

  return (
    <div className='flex flex-col gap-2 border-l-2 border-primary pl-3 text-sm leading-6'>
      <p role='alert' className='wrap-anywhere'>{error.message}</p>
      {securityCheck && (
        <p>Try again to refresh the security check. If the problem continues, reload this page.</p>
      )}
      {seconds > 0 && (
        <p role='timer' className='font-medium tabular-nums'>
          Try again in {time}
        </p>
      )}
    </div>
  )
}
