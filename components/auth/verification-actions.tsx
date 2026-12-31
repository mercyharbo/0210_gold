import type { ApiError } from '@/lib/api/client'
import { Button } from '../ui/button'
import { Spinner } from '../ui/spinner'
import { LoginFeedback } from './login-feedback'

type Props = {
  busy: boolean
  verifying: boolean
  resending: boolean
  verifyError: ApiError | null
  resendError: ApiError | null
  verifyWait: number
  resendWait: number
  verifyPaused: boolean
  resendPaused: boolean
  onResend: () => void
  onLogin: () => void
}

export function VerificationActions({
  busy, verifying, resending, verifyError, resendError, verifyWait, resendWait,
  verifyPaused, resendPaused, onResend, onLogin,
}: Props) {
  const codeError = verifyError && ['CODE_EXPIRED', 'INVALID_CODE'].includes(verifyError.code)

  return (
    <div className='flex flex-col gap-3'>
      {!codeError && (
        <LoginFeedback
          error={verifyError}
          seconds={verifyWait}
          readyMessage='You can try verifying your email again.'
        />
      )}
      <Button type='submit' disabled={busy || verifyPaused} aria-busy={verifying}>
        {verifying && <Spinner />}
        {verifying ? 'Verifying…' : 'Verify email'}
      </Button>
      <LoginFeedback
        error={resendError}
        seconds={resendWait}
        readyMessage='You can request another code.'
      />
      <Button
        type='button'
        variant='outline'
        onClick={onResend}
        disabled={busy || resendPaused}
        aria-busy={resending}
      >
        {resending && <Spinner />}
        {resending ? 'Resending…' : 'Resend code'}
      </Button>
      <Button type='button' variant='link' onClick={onLogin} disabled={busy}>
        Back to login
      </Button>
    </div>
  )
}
