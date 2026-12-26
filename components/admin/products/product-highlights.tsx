'use client'

import { useFieldArray, useFormContext } from 'react-hook-form'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { ProductFormValues } from '@/lib/validations/admin-product'

export function ProductHighlights() {
  const { control, register, formState: { errors } } = useFormContext<ProductFormValues>()
  const { fields, append, remove, move } = useFieldArray({ control, name: 'key_highlights', keyName: 'formKey' })

  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Key highlights</h2></CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-3'>
          {fields.map((field, index) => (
            <Field key={field.formKey} data-invalid={!!errors.key_highlights?.[index]?.text}>
              <FieldLabel htmlFor={`highlight-${index}`} className='sr-only'>
                Highlight {index + 1}
              </FieldLabel>
              <div className='flex items-center gap-2'>
                <Input
                  id={`highlight-${index}`}
                  maxLength={300}
                  placeholder={`Highlight ${index + 1}`}
                  {...register(`key_highlights.${index}.text`)}
                  className='h-10 min-w-0 flex-1 rounded-md'
                  aria-invalid={!!errors.key_highlights?.[index]?.text}
                />
                <Button
                  type='button'
                  variant='ghost'
                  size='icon-sm'
                  disabled={index === 0}
                  aria-label={`Move highlight ${index + 1} up`}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowUp className='size-4' />
                </Button>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon-sm'
                  disabled={index === fields.length - 1}
                  aria-label={`Move highlight ${index + 1} down`}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDown className='size-4' />
                </Button>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon-sm'
                  aria-label={`Remove highlight ${index + 1}`}
                  onClick={() => remove(index)}
                >
                  <Trash2 className='size-4' />
                </Button>
              </div>
              <FieldError>{errors.key_highlights?.[index]?.text?.message}</FieldError>
            </Field>
          ))}

          <FieldError>{errors.key_highlights?.message || errors.key_highlights?.root?.message}</FieldError>

          <div className='flex flex-wrap items-center justify-between gap-3'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              disabled={fields.length >= 20}
              onClick={() => append({ text: '' })}
            >
              <Plus className='size-4' />
              Add highlight
            </Button>
            <span className='text-xs text-gray-600 tabular-nums'>{fields.length} of 20 highlights</span>
          </div>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
