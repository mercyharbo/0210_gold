'use client'

import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { useToast } from '@/stores/hooks/use-toast'
import type {
  RequestEmailVerificationPayload,
  VerifyEmailPayload,
  VerifyEmailResponse,
} from '@/types/authentication'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useStoreVerification } from '@/stores/hooks/use-store-verification'
import { Input } from '@/components/ui/input'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useRetrySeconds } from '@/hooks/use-retry-seconds'
import { verificationSchema } from '@/lib/validations/authentication'
import { VerificationActions } from './verification-actions'
import { Field, FieldError, FieldGroup, FieldLabel } from '../ui/field'
import { VerificationCodeField } from './verification-code-field'
export default function VerifyEmailComp({ email = '' }: { email?: string }) {
  const router = useRouter()
  const handoff = useStoreVerification()
  const form = useForm<VerifyEmailPayload>({
    resolver: zodResolver(verificationSchema),
    defaultValues: { email: email || handoff.email, code: '' },
  })

  const { reset } = handoff
  useEffect(() => {
    reset()
  }, [reset])

  const {
    setError,
    formState: { errors, isSubmitting },
  } = form

  const verifyRequest = useApiRequest<VerifyEmailResponse, VerifyEmailPayload>()
  const resendRequest = useApiRequest<VerifyEmailResponse, RequestEmailVerificationPayload>()
  const { toast } = useToast()
  const locked = useRef(false)
  const [redirecting, setRedirecting] = useState(false)
  const busy = isSubmitting || verifyRequest.loading || resendRequest.loading || redirecting
  const verifyWait = useRetrySeconds(verifyRequest.error)
  const resendWait = useRetrySeconds(resendRequest.error)
  const sharedWait = (verifyWait > 0 && verifyRequest.error?.code === 'RATE_LIMITED') ||
    (resendWait > 0 && resendRequest.error?.code === 'RATE_LIMITED')
  const verifyPaused = sharedWait || verifyWait > 0
  const resendPaused = sharedWait || resendWait > 0

  function clearObsoleteFeedback() {
    if (!verifyWait) verifyRequest.clearError()
    if (!resendWait) resendRequest.clearError()
  }

  async function onSubmit(data: VerifyEmailPayload) {
    if (locked.current || verifyPaused || redirecting) return
    locked.current = true
    let verified = false

    try {
      const response = await verifyRequest.execute(
        'post',
        '/auth/email-verification/confirm',
        data,
      )
      if (
        response.success &&
        response.data?.accepted === true &&
        response.data.next_action === 'sign_in'
      ) {
        toast(response.message || 'Email verified. Sign in to continue.', 'success')
        setRedirecting(true)
        router.replace('/login')
        verified = true
      } else {
        toast('Email verification could not be confirmed. Try again.', 'failure')
      }
    } catch (error: unknown) {
      if (error instanceof ApiError && ['CODE_EXPIRED', 'INVALID_CODE'].includes(error.code)) {
        setError('code', { message: error.message }, { shouldFocus: true })
      } else if (error instanceof ApiError && error.fieldErrors) {
        for (const name of ['email', 'code'] as const) {
          const message = error.fieldErrors[name]?.[0]
          if (message) setError(name, { message })
        }
        const firstInvalid = (['email', 'code'] as const).find((name) => error.fieldErrors?.[name]?.length)
        if (firstInvalid) form.setFocus(firstInvalid)
      }
      toast(error instanceof Error ? error.message : 'Email verification failed. Try again.', 'failure')
    } finally {
      locked.current = verified
    }
  }

  async function resendCode() {
    if (busy || locked.current || resendPaused) return
    locked.current = true

    try {
      if (!(await form.trigger('email', { shouldFocus: true }))) return

      const payload = { email: form.getValues('email').trim() }
      const response = await resendRequest.execute(
        'post',
        '/auth/email-verification/request',
        payload,
      )
      if (response.success && response.data?.accepted === true && response.data.next_action === 'none') {
        if (!verifyWait) verifyRequest.clearError()
        form.resetField('code')
        form.setFocus('code')
        toast(response.message || 'If eligible, you will receive a verification code.', 'info')
      } else {
        toast('The verification-code request could not be confirmed.', 'failure')
      }
    } catch (error: unknown) {
      if (error instanceof ApiError && error.fieldErrors?.email?.[0]) {
        setError('email', { message: error.fieldErrors.email[0] }, { shouldFocus: true })
      }
      toast(error instanceof Error ? error.message : 'The verification code could not be requested. Try again.', 'failure')
    } finally {
      locked.current = false
    }
  }

  return (
    <div className='space-y-8'>
      <header className='space-y-2'>
        <h1 className='account-title'>Verify your email</h1>
        <p className='text-sm text-muted-foreground'>
          Check your inbox and spam folder for the verification code, then enter it below. You can request another code if needed.
        </p>
      </header>

      <form
        onSubmit={event => form.handleSubmit(onSubmit)(event)}
        noValidate
        className='flex flex-col gap-5'
      >
        <FieldGroup>
          <Field data-invalid={Boolean(errors.email)}>
            <FieldLabel htmlFor='verification-email'>Email address</FieldLabel>
            <Input
              id='verification-email'
              type='email'
              autoComplete='email'
              readOnly={busy}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'verification-email-error' : undefined}
              {...form.register('email', {
                onChange: () => {
                  form.resetField('code')
                  clearObsoleteFeedback()
                },
              })}
            />
            <FieldError id='verification-email-error' errors={[errors.email]} />
          </Field>

          <VerificationCodeField
            control={form.control}
            busy={busy}
            onComplete={() => {
              if (!busy && !verifyPaused) void form.handleSubmit(onSubmit)()
            }}
            onEdit={() => {
              if (!verifyWait) verifyRequest.clearError()
            }}
          />
        </FieldGroup>

        <VerificationActions
          busy={busy}
          verifying={isSubmitting}
          resending={resendRequest.loading}
          verifyError={verifyRequest.error}
          resendError={resendRequest.error}
          verifyWait={verifyWait}
          resendWait={resendWait}
          verifyPaused={verifyPaused}
          resendPaused={resendPaused}
          onResend={resendCode}
          onLogin={() => router.push('/login')}
        />
      </form>
    </div>
  )
}
