import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

type Props = {
  busy: boolean
  message?: string
  onSearch: (email: string) => void
}

// Admins are existing accounts. This finds one by exact email; it never creates or invites anyone.
export function AccountLookup({ busy, message, onSearch }: Props) {
  const id = useId()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  function search(event: FormEvent) {
    event.preventDefault()
    const value = email.trim()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('Enter a valid email address.')
      return
    }
    setError('')
    onSearch(value)
  }

  return (
    <form noValidate autoComplete='off' onSubmit={search} className='flex flex-col gap-3'>
      <Field data-invalid={Boolean(error)} className='gap-2'>
        <FieldLabel htmlFor={`${id}-email`}>Account email</FieldLabel>
        <div className='flex gap-2'>
          <Input
            id={`${id}-email`}
            type='email'
            className='h-11 rounded-md'
            value={email}
            aria-invalid={Boolean(error)}
            aria-describedby={`${id}-help ${id}-error`}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button type='submit' variant='outline' className='h-11 rounded-md' disabled={busy}>
            {busy ? 'Searching...' : 'Find account'}
          </Button>
        </div>
        <p id={`${id}-help`} className='text-xs text-foreground/75'>
          The person must already have a verified account.
        </p>
        <FieldError id={`${id}-error`}>{error}</FieldError>
      </Field>
      {message && <p role='status' className='rounded-md bg-muted p-4 text-sm'>{message}</p>}
    </form>
  )
}
