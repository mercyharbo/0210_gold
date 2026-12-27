import { useFormContext } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import type { EstimateValues } from '@/lib/validations/pricing-calculator'

type FieldProps = {
  name: keyof EstimateValues
  label: string
  whole?: boolean
  options?: [string, string][]
}

export function Field({ name, label, whole, options }: FieldProps) {
  const { register, formState: { errors } } = useFormContext<EstimateValues>()
  const message = errors[name]?.message
  const props = {
    ...register(name),
    id: name,
    'aria-invalid': Boolean(message),
    'aria-describedby': message ? name + '-error' : undefined,
  }

  return (
    <div className='grid min-w-0 content-start gap-2'>
      <label htmlFor={name} className='text-sm font-medium'>{label}</label>
      {options ? (
        <select
          {...props}
          className='h-10 w-full rounded-md border bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-primary'
        >
          {options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
        </select>
      ) : (
        <Input key={name} {...props} inputMode={whole ? 'numeric' : 'decimal'} placeholder='0' />
      )}
      {message && <p id={name + '-error'} className='text-sm text-red-700'>{message}</p>}
    </div>
  )
}
