import { Controller, type UseFormReturn } from 'react-hook-form'

import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { PasswordResetValues } from '@/lib/validations/authentication'
import { ConfirmationCodeInput } from './confirmation-code-input'
import { PasswordInput } from './password-input'

type Props = {
  form: UseFormReturn<PasswordResetValues>
  busy: boolean
  onEdit: () => void
}

export function ChangePasswordFields({ form, busy, onEdit }: Props) {
  const { register, control, formState: { errors } } = form

  return (
    <FieldGroup>
      <Field data-invalid={Boolean(errors.email)}>
        <FieldLabel htmlFor='reset-email'>Email address</FieldLabel>
        <Input
          id='reset-email'
          type='email'
          autoComplete='email'
          readOnly={busy}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'reset-email-error' : undefined}
          {...register('email', {
            onChange: () => {
              form.resetField('code')
              onEdit()
            },
          })}
        />
        <FieldError id='reset-email-error' errors={[errors.email]} />
      </Field>
      <Controller
        name='code'
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor='reset-code'>Reset code</FieldLabel>
            <ConfirmationCodeInput
              {...field}
              id='reset-code'
              readOnly={busy}
              aria-invalid={fieldState.invalid}
              aria-describedby={fieldState.invalid ? 'reset-code-error' : undefined}
              onChange={value => {
                if (busy) return
                onEdit()
                field.onChange(value)
              }}
            />
            <FieldError id='reset-code-error' errors={[fieldState.error]} />
          </Field>
        )}
      />
      <Field data-invalid={Boolean(errors.password)}>
        <FieldLabel htmlFor='reset-password'>New password</FieldLabel>
        <PasswordInput
          id='reset-password'
          autoComplete='new-password'
          readOnly={busy}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? 'reset-help reset-password-error' : 'reset-help'}
          {...register('password', { deps: ['confirmPassword'] })}
        />
        <FieldDescription id='reset-help'>
          Use 8–128 characters, including uppercase and lowercase letters,
          a number and a special character.
        </FieldDescription>
        <FieldError id='reset-password-error' errors={[errors.password]} />
      </Field>
      <Field data-invalid={Boolean(errors.confirmPassword)}>
        <FieldLabel htmlFor='reset-confirm-password'>Confirm new password</FieldLabel>
        <PasswordInput
          id='reset-confirm-password'
          autoComplete='new-password'
          readOnly={busy}
          aria-invalid={Boolean(errors.confirmPassword)}
          aria-describedby={errors.confirmPassword ? 'reset-confirm-error' : undefined}
          {...register('confirmPassword')}
        />
        <FieldError id='reset-confirm-error' errors={[errors.confirmPassword]} />
      </Field>
    </FieldGroup>
  )
}
