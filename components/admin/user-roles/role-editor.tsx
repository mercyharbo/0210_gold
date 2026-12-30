import { useId, useMemo, useState, type ReactElement } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import {
  Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter,
  SheetHeader, SheetTitle, SheetTrigger,
} from '@/components/ui/sheet'
import { useAdminUsers } from '@/hooks/use-admin-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { ApiError } from '@/lib/api/client'
import { assignableRoles, roleLabels } from '@/lib/admin/permissions'
import { adminUsersQuery, isAdminUsersKey, userAccessPath } from '@/lib/admin/user-roles-query'
import { accessFormSchema, type AccessFormValues } from '@/lib/validations/admin-user-roles'
import { useToast } from '@/stores/hooks/use-toast'
import type { AccessBody, AdminUser } from '@/types/admin-user-roles'
import { AccountLookup } from './account-lookup'
import { PermissionFields } from './permission-fields'

type Props = { user?: AdminUser; currentId: string; children: ReactElement }

function formValues(user: AdminUser | undefined, adding: boolean): AccessFormValues {
  const role = user?.role === 'admin' || (adding && user?.role === 'customer') ? 'admin' : 'customer'
  return { role, permissions: user?.role === 'admin' ? user.permissions : [] }
}

export function RoleEditor({ user, currentId, children }: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [lookup, setLookup] = useState('')
  const found = useAdminUsers(!user && lookup ? adminUsersQuery({ search: lookup, role: 'all', page: 1 }) : null)
  const match = found.data?.data?.items.find((item) => item.email.toLowerCase() === lookup.toLowerCase())
  const target = user ?? (found.error || found.isValidating ? undefined : match)
  const locked = target ? target.id === currentId || target.role === 'super_admin' : false

  const values = useMemo(() => formValues(target, !user), [target, user])
  const form = useForm<AccessFormValues>({ resolver: zodResolver(accessFormSchema), values, shouldFocusError: true })
  const role = useWatch({ control: form.control, name: 'role' })
  const { errors } = form.formState

  const { execute, loading } = useApiRequest<AdminUser, AccessBody>()
  const { mutate, cache } = useSWRConfig()
  const { toast } = useToast()

  function toggle(next: boolean) {
    if (!next && loading) return
    if (next) {
      setLookup('')
      form.reset(formValues(user, !user))
    }
    setOpen(next)
  }

  const save = form.handleSubmit(async (values) => {
    if (loading || !target || locked) return
    let saved

    try {
      saved = await execute('put', userAccessPath(target.id), {
        role: values.role,
        permissions: values.role === 'admin' ? values.permissions : [],
      })
    } catch (failure: unknown) {
      const fields = failure instanceof ApiError ? failure.fieldErrors ?? {} : {}
      const message = Object.entries(fields).find(([key]) => key.startsWith('permissions'))?.[1]?.[0]
      if (message) form.setError('permissions', { message }, { shouldFocus: true })
      toast(failure instanceof Error ? failure.message : 'Unable to update access.', 'failure')
      return
    }

    toast(saved.message || 'Access updated.', 'success')
    setOpen(false)

    try {
      await mutate(isAdminUsersKey)
      if ([...cache.keys()].some((key) => isAdminUsersKey(key) && cache.get(key)?.error)) {
        throw new Error('Refresh failed')
      }
    } catch {
      toast('Access was updated, but refreshing users failed. Reload to see the latest roles.', 'warning')
    }
  })

  const lookupMessage = !user && lookup && !found.isValidating
    ? found.error?.message ?? (!match
      ? 'No account uses this email. The person must create and verify an account first.'
      : undefined)
    : undefined
  const lockedMessage = target?.id === currentId
    ? 'You cannot change your own access.'
    : 'Super admins have full access, which cannot be changed here.'

  return (
    <Sheet open={open} onOpenChange={toggle}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent className='gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl'>
        <SheetHeader className='gap-1 border-b p-6'>
          <SheetTitle>{user ? 'Edit user role' : 'Add admin'}</SheetTitle>
          <SheetDescription>Changes apply the next time this person uses the admin area.</SheetDescription>
        </SheetHeader>
        <div className='flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6'>
          {!user && <AccountLookup busy={found.isValidating} message={lookupMessage} onSearch={setLookup} />}
          {target && (
            <form id={`${id}-form`} noValidate autoComplete='off' onSubmit={save} className='flex flex-col gap-5'>
              <fieldset disabled={loading} className='flex min-w-0 flex-col gap-5'>
                {(['name', 'email'] as const).map((key) => (
                  <Field key={key} className='gap-2'>
                    <FieldLabel htmlFor={`${id}-${key}`}>{key === 'name' ? 'Name' : 'Email address'}</FieldLabel>
                    <Input id={`${id}-${key}`} readOnly value={target[key]} className='h-10 rounded-md bg-muted' />
                  </Field>
                ))}
                {locked ? (
                  <p role='status' className='rounded-md bg-muted p-4 text-sm'>{lockedMessage}</p>
                ) : (
                  <>
                    <Field className='gap-2'>
                      <FieldLabel htmlFor={`${id}-role`}>Role</FieldLabel>
                      <Controller
                        control={form.control}
                        name='role'
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange} disabled={loading}>
                            <SelectTrigger ref={field.ref} id={`${id}-role`} size='md' className='h-10 w-full'>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {assignableRoles.map(name => (
                                <SelectItem key={name} value={name}>{roleLabels[name]}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </Field>
                    <section className='flex flex-col gap-2 border-t pt-5'>
                      <h3 className='text-base font-semibold'>Permissions</h3>
                      <PermissionFields role={role} control={form.control} describedBy={`${id}-permissions-error`} />
                      <FieldError id={`${id}-permissions-error`}>
                        {errors.permissions?.message}
                      </FieldError>
                    </section>
                  </>
                )}
              </fieldset>
            </form>
          )}
        </div>
        <SheetFooter className='flex-row justify-end border-t p-4 sm:px-6'>
          <SheetClose asChild>
            <Button type='button' className='h-10 rounded-md' variant='outline' disabled={loading}>Cancel</Button>
          </SheetClose>
          <Button type='submit' form={`${id}-form`} className='h-10 rounded-md' disabled={!target || locked || loading}>
            {loading ? 'Saving...' : 'Save access'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
