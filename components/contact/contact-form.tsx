import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

export function ContactForm() {
  return (
    <section aria-labelledby='contact-form-heading' className='flex flex-col gap-6 bg-gray-50 p-6 md:p-8'>
      <div className='flex flex-col gap-3'>
        <h2 id='contact-form-heading' className='text-2xl font-medium'>Send us a message</h2>
        <p id='contact-form-unavailable' className='text-sm leading-relaxed text-gray-600'>
          Our contact form is not available yet. Please use the contact details
          on this page to reach us directly.
        </p>
      </div>

      <form aria-describedby='contact-form-unavailable'>
        {/* No handler or request until the email service is integrated. */}
        <fieldset disabled className='flex min-w-0 flex-col gap-6'>
          <legend className='sr-only'>Contact message — currently unavailable</legend>
          <FieldGroup>
            <Field data-disabled>
              <FieldLabel htmlFor='contact-name'>Name</FieldLabel>
              <Input id='contact-name' name='name' autoComplete='name' placeholder='Your name' className='h-12 rounded-none border-gray-200 bg-background' />
            </Field>
            <Field data-disabled>
              <FieldLabel htmlFor='contact-email'>Email address</FieldLabel>
              <Input id='contact-email' name='email' type='email' autoComplete='email' placeholder='Your email address' className='h-12 rounded-none border-gray-200 bg-background' />
            </Field>
            <Field data-disabled>
              <FieldLabel htmlFor='contact-subject'>Subject</FieldLabel>
              <Input id='contact-subject' name='subject' placeholder='What would you like help with?' className='h-12 rounded-none border-gray-200 bg-background' />
            </Field>
            <Field data-disabled>
              <FieldLabel htmlFor='contact-message'>Message</FieldLabel>
              <Textarea id='contact-message' name='message' rows={5} placeholder='Tell us a little more' className='min-h-36 resize-none rounded-none border-gray-200 bg-background' />
            </Field>
          </FieldGroup>
          <Button type='button' disabled className='h-12 w-fit rounded-none bg-secondary px-6 text-primary-foreground'>
            Send message
          </Button>
        </fieldset>
      </form>
    </section>
  )
}
