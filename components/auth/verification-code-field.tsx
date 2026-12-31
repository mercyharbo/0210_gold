import { Controller, type Control } from 'react-hook-form'
import type { VerifyEmailPayload } from '@/types/authentication'
import { Field, FieldError, FieldLabel } from '../ui/field'
import { ConfirmationCodeInput } from './confirmation-code-input'

type Props = {
  control: Control<VerifyEmailPayload>
  busy: boolean
  onComplete: () => void
  onEdit: () => void
}

export function VerificationCodeField({ control, busy, onComplete, onEdit }: Props) {
  return (
    <Controller
      name='code'
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor='code'>Verification code</FieldLabel>
          <ConfirmationCodeInput
            {...field}
            id='code'
            onComplete={onComplete}
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.invalid ? 'code-error' : undefined}
            readOnly={busy}
            onChange={value => {
              if (busy) return
              onEdit()
              field.onChange(value)
            }}
          />
          <FieldError id='code-error' errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}
