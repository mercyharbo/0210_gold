import { useFieldArray, useFormContext } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { validDecimal, type Draft } from '@/lib/admin/procurement'
import type { SupplierLine } from '@/lib/validations/procurement'

export function LineSummary({ line }: { line: SupplierLine }) {
  const options = [line.variant_sku, line.color, line.size, line.karat, line.weight_grams && `${line.weight_grams} g each`]

  return (
    <div className='flex flex-col gap-1 wrap-anywhere'>
      <p className='text-sm font-medium'>Line {line.position + 1} · {line.name} × {line.quantity}</p>
      <p className='text-xs text-muted-foreground'>{options.filter(Boolean).join(' · ')}</p>
    </div>
  )
}

export function InspectionLine({ line, index }: { line: SupplierLine; index: number }) {
  const { control, register, formState: { errors } } = useFormContext<Draft>()
  const name = `lines.${index}.pieces` as const
  const { fields, append, remove } = useFieldArray({ control, name })

  return (
    <section className='flex min-w-0 flex-col gap-4 border-t py-4'>
      <LineSummary line={line} />
      {line.karat && !line.weight_grams && (
        <p className='text-sm'>The original weight is missing. This inspection will stay on hold for review.</p>
      )}
      {fields.map((field, piece) => {
        const path = `${name}.${piece}` as const
        const error = errors.lines?.[index]?.pieces?.[piece]

        return (
          <fieldset key={field.id} className='flex min-w-0 flex-col gap-4 rounded-lg border p-4'>
            <legend className='px-1 text-sm font-medium'>Piece {piece + 1}</legend>
            <fieldset className='flex flex-wrap gap-4 text-sm'>
              <legend className='pb-2'>Do the design, condition and selected options match?</legend>
              {['Yes', 'No'].map(label => (
                <label key={label} className='flex items-center gap-2'>
                  <input
                    type='radio'
                    value={label.toLowerCase()}
                    aria-describedby={error?.design_matches && path + '-match'}
                    {...register(`${path}.design_matches`, { required: 'Choose Yes or No.' })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {error?.design_matches && <FieldError id={path + '-match'}>{error.design_matches.message}</FieldError>}
            {(line.karat || line.weight_grams) && (
              <div className='grid gap-4 sm:grid-cols-2'>
                <Field>
                  <FieldLabel htmlFor={path + '-grams'}>Measured weight (g)</FieldLabel>
                  <Input
                    id={path + '-grams'}
                    inputMode='decimal'
                    className='h-10'
                    aria-invalid={Boolean(error?.weight_grams)}
                    aria-describedby={error?.weight_grams && path + '-grams-error'}
                    {...register(`${path}.weight_grams`, {
                      validate: value => validDecimal(value.trim(), 9, 3) || 'Enter positive grams with up to three decimal places.',
                    })}
                  />
                  {error?.weight_grams && <FieldError id={path + '-grams-error'}>{error.weight_grams.message}</FieldError>}
                </Field>
                <Field>
                  <FieldLabel htmlFor={path + '-karat'}>Observed purity</FieldLabel>
                  <Input
                    id={path + '-karat'}
                    placeholder='18k'
                    className='h-10'
                    aria-invalid={Boolean(error?.karat)}
                    aria-describedby={error?.karat && path + '-karat-error'}
                    {...register(`${path}.karat`, {
                      validate: value => /^(?:[1-9]|1\d|2[0-4])k$/i.test(value.trim()) || 'Enter a purity from 1k to 24k.',
                    })}
                  />
                  {error?.karat && <FieldError id={path + '-karat-error'}>{error.karat.message}</FieldError>}
                </Field>
              </div>
            )}
            <Button type='button' variant='outline' className='self-start' onClick={() => remove(piece)}>
              Remove piece {piece + 1}
            </Button>
          </fieldset>
        )
      })}
      <div className='flex flex-wrap items-center gap-3'>
        <Button
          type='button'
          variant='outline'
          disabled={fields.length >= 10000}
          onClick={() => append({ design_matches: '', weight_grams: '', karat: '' })}
        >
          Add received piece
        </Button>
        <p role='status' className='text-sm'>{fields.length} recorded · {line.quantity} expected</p>
      </div>
    </section>
  )
}
