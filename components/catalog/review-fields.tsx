'use client'

import { Star } from 'lucide-react'
import { useController, useWatch, type UseFormReturn } from 'react-hook-form'

import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import type { ReviewFormValues } from '@/types/reviews'

// Shared rating and comment inputs for the product form and the profile edit dialog.
export function ReviewFields({ form, idPrefix }: {
  form: UseFormReturn<ReviewFormValues>
  idPrefix: string
}) {
  const { errors } = form.formState
  // Radio inputs ignore valueAsNumber, so the controller stores the rating as a number.
  const { field: rating } = useController({ control: form.control, name: 'rating' })
  const comment = useWatch({ control: form.control, name: 'comment' }) ?? ''

  return (
    <>
      <fieldset
        className='flex flex-col gap-3'
        aria-describedby={errors.rating ? `${idPrefix}-rating-error` : undefined}
      >
        <legend className='pb-3 text-sm font-medium'>Your rating</legend>

        <div className='flex w-fit items-center'>
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className='relative flex h-11 w-7 cursor-pointer items-center justify-center hover:text-primary has-focus-visible:outline-2 has-focus-visible:outline-primary has-disabled:cursor-not-allowed has-disabled:opacity-60'
            >
              <input
                type='radio'
                name={rating.name}
                value={value}
                checked={rating.value === value}
                aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                className='sr-only'
                ref={value === 1 ? rating.ref : undefined}
                onChange={() => rating.onChange(value)}
                onBlur={rating.onBlur}
              />
              <Star aria-hidden='true' className='size-6' fill={value <= rating.value ? 'currentColor' : 'none'} />
            </label>
          ))}
        </div>

        <FieldError id={`${idPrefix}-rating-error`} errors={[errors.rating]} />
      </fieldset>

      <Field className='gap-2' data-invalid={Boolean(errors.comment)}>
        <FieldLabel htmlFor={`${idPrefix}-comment`}>Your review</FieldLabel>
        <Textarea
          id={`${idPrefix}-comment`}
          rows={5}
          maxLength={2000}
          aria-invalid={Boolean(errors.comment)}
          aria-describedby={`${idPrefix}-count${errors.comment ? ` ${idPrefix}-comment-error` : ''}`}
          className='rounded-none border-gray-300'
          {...form.register('comment')}
        />
        <p id={`${idPrefix}-count`} className='text-xs'>{comment.length} / 2,000 characters</p>
        <FieldError id={`${idPrefix}-comment-error`} errors={[errors.comment]} />
      </Field>
    </>
  )
}
