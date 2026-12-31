'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { useApiRequest } from '@/hooks/use-api-request'
import { useRetrySeconds } from '@/hooks/use-retry-seconds'
import { ApiError } from '@/lib/api/client'
import { signupSchema } from '@/lib/validations/authentication'
import { useStoreVerification } from '@/stores/hooks/use-store-verification'
import { useToast } from '@/stores/hooks/use-toast'
import type {
  GoogleAuthorization,
  RequestEmailVerificationPayload,
  SignupPayload,
  SignupResponse,
  VerifyEmailResponse,
} from '@/types/authentication'
import { GoogleButton } from './google-button'
import { LoginFeedback } from './login-feedback'
import { SignupFields } from './signup-fields'

export function SignupForm() {
  const router = useRouter()
  const { toast } = useToast()
  const { prepare } = useStoreVerification()
  const [createdEmail, setCreatedEmail] = useState('')
  const [redirecting, setRedirecting] = useState(false)
  const submitting = useRef(false)
  const form = useForm<SignupPayload>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', password: '' },
    mode: 'onBlur',
    shouldFocusError: true,
  })
  const signup = useApiRequest<SignupResponse, SignupPayload>()
  const code = useApiRequest<VerifyEmailResponse, RequestEmailVerificationPayload>()
  const google = useApiRequest<GoogleAuthorization>()
  const signupWait = useRetrySeconds(signup.error)
  const googleWait = useRetrySeconds(google.error)
  const codeWait = useRetrySeconds(code.error)

  const { errors, isSubmitting } = form.formState
  const busy = isSubmitting || signup.loading || code.loading || google.loading || redirecting
  const sharedWait = (signupWait > 0 && signup.error?.code === 'RATE_LIMITED') ||
    (googleWait > 0 && google.error?.code === 'RATE_LIMITED')
  const signupPaused = sharedWait || signupWait > 0
  const googlePaused = sharedWait || googleWait > 0

  function continueToVerification(email: string) {
    prepare(email)
    setRedirecting(true)
    router.replace('/verify-email')
  }

  async function requestCode(email: string) {
    if (codeWait || code.loading || redirecting) return

    try {
      const response = await code.execute('post', '/auth/email-verification/request', { email })
      if (!response.success || response.data?.accepted !== true || response.data.next_action !== 'none') {
        toast('We couldn’t confirm the code request. Try again or enter a code you received.', 'failure')
        return
      }
      toast(response.message || 'Check your inbox for the verification code.', 'info')
      continueToVerification(email)
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to request your verification code.', 'failure')
    }
  }

  async function onSubmit(values: SignupPayload) {
    if (submitting.current || createdEmail || signupPaused || redirecting || google.loading) return
    submitting.current = true

    try {
      const response = await signup.execute('post', '/auth/signup', {
        name: values.name,
        email: values.email,
        password: values.password,
      })
      if (!response.success || response.data?.accepted !== true || response.data.next_action !== 'verify_email') {
        toast('Account creation could not be confirmed. Try again.', 'failure')
        return
      }

      toast(response.message || 'Verify your email to continue.', 'success')
      setCreatedEmail(values.email)
      form.reset()
      await requestCode(values.email)
    } catch (failure) {
      if (failure instanceof ApiError && failure.fieldErrors) {
        let focus = true
        for (const name of ['name', 'email', 'password'] as const) {
          const message = failure.fieldErrors[name]?.[0]
          if (message) {
            form.setError(name, { message }, { shouldFocus: focus })
            focus = false
          }
        }
      }
      toast(failure instanceof Error ? failure.message : 'Unable to create your account.', 'failure')
    } finally {
      submitting.current = false
    }
  }

  async function googleSubmit() {
    if (submitting.current || busy || googlePaused || createdEmail) return
    submitting.current = true

    try {
      const response = await google.execute('post', '/auth/google/start')
      const url = response.data?.authorization_url
      if (typeof url !== 'string' || !url.startsWith('https://')) {
        throw new Error('Google sign-in is unavailable. Try again.')
      }
      setRedirecting(true)
      window.location.assign(url)
    } catch (failure) {
      setRedirecting(false)
      toast(failure instanceof Error ? failure.message : 'Google sign-in failed. Try again.', 'failure')
    } finally {
      submitting.current = false
    }
  }

  return (
    <div className='flex flex-col gap-8'>
      <header className='flex flex-col gap-2'>
        <h1 className='account-title'>{createdEmail ? 'Verify your email' : 'Create an account'}</h1>
        <p className='wrap-anywhere text-sm text-muted-foreground'>
          {createdEmail || 'Create your 0210 Gold account. Verify your email, then sign in.'}
        </p>
      </header>

      {createdEmail ? (
        <div className='flex flex-col gap-4'>
          <p role='status' className='text-sm'>
            {redirecting ? 'Opening verification…' : busy ? 'Requesting a code…' :
              'Your registration is complete. You can request another code without signing up again.'}
          </p>
          <LoginFeedback error={code.error} seconds={codeWait} readyMessage='You can request a code again.' />
          <Button type='button' disabled={busy || codeWait > 0} onClick={() => requestCode(createdEmail)}>
            Request another code
          </Button>
          <Button type='button' variant='outline' disabled={busy} onClick={() => continueToVerification(createdEmail)}>
            I already have a code
          </Button>
        </div>
      ) : (
        <>
          <form
            noValidate
            onSubmit={(event) => form.handleSubmit(onSubmit)(event)}
            className='flex flex-col gap-5'
          >
            <SignupFields register={form.register} errors={errors} busy={busy} />
            <LoginFeedback error={signup.error} seconds={signupWait} readyMessage='You can try signing up again.' />
            <Button type='submit' disabled={busy || signupPaused} aria-busy={isSubmitting}>
              {isSubmitting ? 'Creating account…' : 'Create account'}
            </Button>
          </form>
          <div className='flex flex-col gap-5'>
            <div className='account-divider' aria-hidden='true'>Or</div>
            <GoogleButton onClick={googleSubmit} disabled={busy || googlePaused} loading={google.loading} />
            <LoginFeedback error={google.error} seconds={googleWait} />
          </div>
        </>
      )}
      <p className='border-t border-foreground/10 pt-6 text-sm text-muted-foreground'>
        Already have an account?{' '}
        <Link href='/login' className='font-semibold text-foreground underline underline-offset-4'>
          Sign in
        </Link>
      </p>
    </div>
  )
}
