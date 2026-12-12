import { useId, useState, type ReactElement } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter,
  SheetHeader, SheetTitle, SheetTrigger,
} from '@/components/ui/sheet'
import { PermissionFields, roles, type Member } from './permission-fields'

type Props = {
  member?: Member
  children: ReactElement
  onApply: (member: Member) => void
  emailTaken: (email: string) => boolean
}

export function RoleEditor({ member, children, onApply, emailTaken }: Props) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const form = useForm<Member>({
    defaultValues: member ?? { name: '', email: '', role: 'Admin', permissions: [] },
  })
  const role = useWatch({ control: form.control, name: 'role' })
  const { errors } = form.formState

  function toggle(next: boolean) {
    if (next) {
      form.reset(member ?? { name: '', email: '', role: 'Admin', permissions: [] })
    }
    setOpen(next)
  }

  const apply = form.handleSubmit((values) => {
    onApply({
      ...values,
      name: values.name.trim(),
      email: values.email.trim(),
      permissions: values.role === 'Admin' ? values.permissions : [],
    })
    setOpen(false)
  })

  return (
    <Sheet open={open} onOpenChange={toggle}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent className='gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl'>
        <SheetHeader className='gap-1 border-b p-6'>
          <SheetTitle>{member ? 'Edit user role' : 'Add admin'}</SheetTitle>
          <SheetDescription>Preview only. Account access stays unchanged.</SheetDescription>
        </SheetHeader>
        <form noValidate autoComplete='off' onSubmit={apply} className='flex min-h-0 flex-1 flex-col'>
          <div className='flex flex-1 flex-col gap-5 overflow-y-auto p-6'>
            <Field className='gap-2'>
              <FieldLabel htmlFor={`${id}-name`}>Name</FieldLabel>
              <Input
                id={`${id}-name`}
                className='h-11 rounded-md'
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? `${id}-name-error` : undefined}
                {...form.register('name', { validate: (value) => Boolean(value.trim()) || 'Enter a name.' })}
              />
              <FieldError id={`${id}-name-error`}>{errors.name?.message}</FieldError>
            </Field>
            <Field className='gap-2'>
              <FieldLabel htmlFor={`${id}-email`}>Email address</FieldLabel>
              <Input
                id={`${id}-email`}
                type='email'
                className='h-11 rounded-md'
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? `${id}-email-error` : undefined}
                {...form.register('email', {
                  validate: (value) => {
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
                      return 'Enter a valid email address.'
                    }
                    return !emailTaken(value.trim()) || 'This email is already listed.'
                  },
                })}
              />
              <FieldError id={`${id}-email-error`}>{errors.email?.message}</FieldError>
            </Field>
            <Field className='gap-2'>
              <FieldLabel htmlFor={`${id}-role`}>Role</FieldLabel>
              <select
                id={`${id}-role`}
                className='h-11 rounded-md border border-input bg-background px-3 text-sm'
                {...form.register('role')}
              >
                {roles.map((name) => <option key={name}>{name}</option>)}
              </select>
            </Field>
            <section className='flex flex-col gap-2 border-t pt-5'>
              <h3 className='text-base font-semibold'>Permissions</h3>
              <PermissionFields role={role} register={form.register} />
            </section>
          </div>
          <SheetFooter className='flex-row justify-end border-t p-4 sm:px-6'>
            <SheetClose asChild>
              <Button type='button' className='h-11 rounded-md' variant='outline'>Cancel</Button>
            </SheetClose>
            <Button type='submit' className='h-11 rounded-md'>Apply locally</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
