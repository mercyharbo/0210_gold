'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSWRConfig } from 'swr'

import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useApiRequest } from '@/hooks/use-api-request'
import { useRetrySeconds } from '@/hooks/use-retry-seconds'
import { ApiError } from '@/lib/api/client'
import { isUserScopedKey, resetSessionUi } from '@/lib/auth/client-session'
import { passwordResetSchema, type PasswordResetValues } from '@/lib/validations/authentication'
import { useToast } from '@/stores/hooks/use-toast'
import type { PasswordResetConfirmPayload, PasswordResetResponse } from '@/types/authentication'
import { ChangePasswordFields } from './change-password-fields'
import { LoginFeedback } from './login-feedback'

export function ChangePasswordForm() {
  const router = useRouter()
  const { mutate } = useSWRConfig()
  const { toast } = useToast()
  const locked = useRef(false)
  const [completed, setCompleted] = useState('')
  const form = useForm<PasswordResetValues>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: { email: '', code: '', password: '', confirmPassword: '' },
    shouldFocusError: true,
  })
  const request = useApiRequest<PasswordResetResponse, PasswordResetConfirmPayload>()
  const seconds = useRetrySeconds(request.error)

  const busy = form.formState.isSubmitting || request.loading
  const codeError = request.error && ['CODE_EXPIRED', 'INVALID_CODE'].includes(request.error.code)
  const uncertain = request.error?.code === 'SESSION_REVOCATION_UNCONFIRMED'

  async function onSubmit(values: PasswordResetValues) {
    if (locked.current || completed || seconds || uncertain) return
    locked.current = true

    try {
      const response = await request.execute('post', '/auth/password-reset/confirm', {
        email: values.email,
        code: values.code,
        password: values.password,
      })
      if (!response.success || response.data?.accepted !== true || response.data.next_action !== 'sign_in') {
        toast('We couldn’t confirm the password change. Try signing in before requesting a new code.', 'failure')
        locked.current = false
        return
      }

      const message = response.message || 'Password reset. Sign in again.'
      setCompleted(message)
      toast(message, 'success')
    } catch (error) {
      locked.current = false
      if (error instanceof ApiError) {
        if (['INVALID_CODE', 'CODE_EXPIRED'].includes(error.code)) {
          form.setError('code', { message: error.message }, { shouldFocus: true })
        } else if (error.fieldErrors) {
          let focus = true
          for (const name of ['email', 'code', 'password'] as const) {
            const message = error.fieldErrors[name]?.[0]
            if (message) {
              form.setError(name, { message }, { shouldFocus: focus })
              focus = false
            }
          }
        }
      }
      toast(error instanceof Error ? error.message : 'Unable to change your password. Try again.', 'failure')
      return
    }

    form.reset()
    resetSessionUi()
    try {
      await mutate(isUserScopedKey, undefined, { revalidate: false })
      router.refresh()
    } catch {
      window.location.replace('/login')
    }
  }

  if (completed || uncertain) {
    return (
      <section className='flex flex-col gap-5'>
        <h1 className='account-title'>{completed ? 'Password changed' : 'Sign-out unconfirmed'}</h1>
        <p role={completed ? 'status' : 'alert'} className='text-sm leading-6'>
          {completed || request.error?.message}
        </p>
        <Button asChild>
          <Link href='/login'>Sign in</Link>
        </Button>
      </section>
    )
  }

  return (
    <div className='flex flex-col gap-8'>
      <header className='space-y-2'>
        <h1 className='account-title'>Choose a new password</h1>
        <p className='text-sm leading-6 text-muted-foreground'>
          Enter your email and six-digit reset code. Changing your password
          signs this account out on all devices.
        </p>
      </header>

      <form
        noValidate
        onSubmit={event => form.handleSubmit(onSubmit)(event)}
        className='flex flex-col gap-5'
      >
        <ChangePasswordFields
          form={form}
          busy={busy}
          onEdit={() => {
            if (!seconds) request.clearError()
          }}
        />
        {!codeError && (
          <LoginFeedback
            error={request.error}
            seconds={seconds}
            readyMessage='You can try changing your password again.'
          />
        )}
        <Button type='submit' disabled={busy || seconds > 0} aria-busy={busy}>
          {busy && <Spinner />}
          {busy ? 'Changing password…' : 'Change password'}
        </Button>
      </form>

      <nav aria-label='Password recovery' className='flex flex-wrap justify-between gap-4 text-sm'>
        <Link href='/forgot-password' className='font-medium underline underline-offset-4'>
          Request another code
        </Link>
        <Link href='/login' className='font-medium underline underline-offset-4'>
          Back to login
        </Link>
      </nav>
    </div>
  )
}
