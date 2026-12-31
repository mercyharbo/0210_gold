'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useApiRequest } from '@/hooks/use-api-request'
import { useRetrySeconds } from '@/hooks/use-retry-seconds'
import { ApiError } from '@/lib/api/client'
import { passwordResetRequestSchema } from '@/lib/validations/authentication'
import { useToast } from '@/stores/hooks/use-toast'
import type { PasswordResetRequestPayload, PasswordResetResponse } from '@/types/authentication'
import { LoginFeedback } from './login-feedback'

export function ForgotPasswordForm() {
  const router = useRouter()
  const { toast } = useToast()
  const locked = useRef(false)
  const [redirecting, setRedirecting] = useState(false)
  const [limitedEmail, setLimitedEmail] = useState('')
  const form = useForm<PasswordResetRequestPayload>({
    resolver: zodResolver(passwordResetRequestSchema),
    defaultValues: { email: '' },
    shouldFocusError: true,
  })
  const email = useWatch({ control: form.control, name: 'email' })
  const request = useApiRequest<PasswordResetResponse, PasswordResetRequestPayload>()
  const seconds = useRetrySeconds(request.error)

  const { errors, isSubmitting } = form.formState
  const busy = isSubmitting || request.loading || redirecting
  const applies = request.error?.code !== 'AUTH_RATE_LIMITED' ||
    !limitedEmail || email.trim().toLowerCase() === limitedEmail
  const paused = applies && seconds > 0

  async function onSubmit(values: PasswordResetRequestPayload) {
    if (locked.current || paused || redirecting) return
    locked.current = true
    let navigating = false

    try {
      const response = await request.execute('post', '/auth/password-reset/request', {
        email: values.email,
      })
      if (!response.success || response.data?.accepted !== true || response.data.next_action !== 'none') {
        toast('The reset request could not be confirmed. Try again.', 'failure')
        return
      }

      toast(response.message || 'If eligible, you will receive a password reset code.', 'info')
      router.push('/change-password')
      navigating = true
      setRedirecting(true)
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'AUTH_RATE_LIMITED') {
          setLimitedEmail(values.email.toLowerCase())
        }
        const message = error.fieldErrors?.email?.[0]
        if (message) {
          form.setError('email', { message }, { shouldFocus: true })
        }
      }
      toast(error instanceof Error ? error.message : 'Unable to request a reset code. Try again.', 'failure')
    } finally {
      locked.current = navigating
    }
  }

  return (
    <div className='flex flex-col gap-8'>
      <header className='space-y-2'>
        <h1 className='account-title'>Forgot your password?</h1>
        <p className='text-sm leading-6 text-muted-foreground'>
          Enter your account email to request a six-digit code. Check your inbox
          and spam folder, then use the code to choose a new password.
        </p>
      </header>

      <form
        noValidate
        onSubmit={event => form.handleSubmit(onSubmit)(event)}
        className='flex flex-col gap-5'
      >
        <Field data-invalid={Boolean(errors.email)}>
          <FieldLabel htmlFor='forgot-password-email'>Email address</FieldLabel>
          <Input
            id='forgot-password-email'
            type='email'
            autoComplete='email'
            placeholder='you@example.com'
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'forgot-password-error' : 'reset-limit'}
            readOnly={busy}
            {...form.register('email', {
              onChange: () => {
                if (!seconds) request.clearError()
              },
            })}
          />
          <FieldError id='forgot-password-error' errors={[errors.email]} />
          <p id='reset-limit' className='text-sm text-muted-foreground'>
            You can request up to 3 codes per email every 10 minutes.
          </p>
        </Field>

        <LoginFeedback
          error={applies ? request.error : null}
          seconds={seconds}
          readyMessage='You can request a reset code again.'
        />
        <Button type='submit' disabled={busy || paused} aria-busy={busy}>
          {busy && <Spinner />}
          {busy ? 'Requesting code…' : 'Send reset code'}
        </Button>
      </form>

      <nav aria-label='Password recovery' className='flex flex-wrap justify-between gap-4 text-sm'>
        <Link href='/change-password' className='font-medium underline underline-offset-4'>
          I already have a code
        </Link>
        <Link href='/login' className='font-medium underline underline-offset-4'>
          Back to login
        </Link>
      </nav>
    </div>
  )
}
