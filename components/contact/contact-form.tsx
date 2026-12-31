'use client'

import { useForm } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { draftUrl } from '@/lib/catalog/support'

export function ContactForm({ email, whatsapp }: { email?: string, whatsapp?: string }) {
  const { register, handleSubmit, formState: { errors } } = useForm<{ message: string }>()

  function openDraft(destination: string) {
    return handleSubmit(({ message }) => {
      window.location.assign(draftUrl(destination, message))
    })
  }

  return (
    <section aria-labelledby='contact-form-heading' className='flex flex-col gap-6 bg-gray-50 p-6 md:p-8'>
      <div className='flex flex-col gap-3'>
        <h2 id='contact-form-heading' className='text-2xl font-medium'>Write a message</h2>
        <p className='text-sm leading-relaxed'>
          Include a product link or your order reference. Opening a draft shares
          the text with your chosen app. Review it there and press send.
        </p>
      </div>
      <Field>
        <FieldLabel htmlFor='contact-message'>Message</FieldLabel>
        <Textarea
          id='contact-message'
          autoComplete='off'
          aria-describedby='message-help message-error'
          aria-invalid={!!errors.message}
          maxLength={400}
          rows={5}
          className='min-h-36 rounded-none border-gray-200 bg-background'
          {...register('message', {
            required: 'Enter a message.',
            validate: (value) => value.trim().length > 0 || 'Enter a message.',
          })}
        />
        <p id='message-help' className='text-sm leading-relaxed'>
          Up to 400 characters. Leave out passwords, verification codes and payment details.
        </p>
        <span id='message-error' role='alert' className='text-sm text-destructive'>
          {errors.message?.message}
        </span>
      </Field>
      <div className='flex flex-wrap gap-3'>
        {whatsapp && (
          <Button type='button' className='h-12 cursor-pointer rounded-none' onClick={openDraft(whatsapp)}>
            Open WhatsApp
          </Button>
        )}
        {email && (
          <Button type='button' variant='outline' className='h-12 cursor-pointer rounded-none' onClick={openDraft(email)}>
            Open email app
          </Button>
        )}
      </div>
    </section>
  )
}
