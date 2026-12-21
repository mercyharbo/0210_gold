'use client'

import { Input } from '@/components/ui/input'
import { FieldLabel } from '@/components/ui/field'

export function ProductRangeFilter({
  idPrefix,
  legend,
  minLabel,
  maxLabel,
  minPlaceholder,
  maxPlaceholder,
  minValue,
  maxValue,
  minError,
  maxError,
  helperText,
  inputMode,
  onMinChange,
  onMaxChange,
}: {
  idPrefix: string
  legend: string
  minLabel: string
  maxLabel: string
  minPlaceholder: string
  maxPlaceholder: string
  minValue: string
  maxValue: string
  minError: string | null
  maxError: string | null
  helperText?: string
  inputMode: 'decimal' | 'numeric'
  onMinChange: (value: string) => void
  onMaxChange: (value: string) => void
}) {
  const errorId = `${idPrefix}-error`
  const helperId = `${idPrefix}-helper`
  const activeError = minError || maxError

  return (
    <fieldset className='flex min-w-0 flex-col gap-2.5'>
      <legend className='text-sm font-medium text-foreground'>{legend}</legend>

      <div className='grid grid-cols-2 gap-3'>
        <div className='flex min-w-0 flex-col gap-1.5'>
          <FieldLabel htmlFor={`${idPrefix}-min`} className='text-xs text-gray-600'>
            {minLabel}
          </FieldLabel>
          <Input
            id={`${idPrefix}-min`}
            type='text'
            inputMode={inputMode}
            placeholder={minPlaceholder}
            value={minValue}
            onChange={(event) => onMinChange(event.target.value)}
            aria-invalid={Boolean(minError)}
            aria-describedby={minError ? errorId : helperText ? helperId : undefined}
            className='h-10 rounded-md bg-background'
          />
        </div>

        <div className='flex min-w-0 flex-col gap-1.5'>
          <FieldLabel htmlFor={`${idPrefix}-max`} className='text-xs text-gray-600'>
            {maxLabel}
          </FieldLabel>
          <Input
            id={`${idPrefix}-max`}
            type='text'
            inputMode={inputMode}
            placeholder={maxPlaceholder}
            value={maxValue}
            onChange={(event) => onMaxChange(event.target.value)}
            aria-invalid={Boolean(maxError)}
            aria-describedby={maxError ? errorId : helperText ? helperId : undefined}
            className='h-10 rounded-md bg-background'
          />
        </div>
      </div>

      {activeError ? (
        <p id={errorId} role='alert' className='text-xs text-destructive'>
          {activeError}
        </p>
      ) : helperText ? (
        <p id={helperId} className='text-xs leading-5 text-gray-600'>
          {helperText}
        </p>
      ) : null}
    </fieldset>
  )
}
