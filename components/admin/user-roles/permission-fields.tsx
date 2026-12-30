import { useController, type Control } from 'react-hook-form'
import { changePermission, permissionGroups } from '@/lib/admin/permissions'
import type { AccessFormValues } from '@/lib/validations/admin-user-roles'
import type { UserRole } from '@/types/admin-user-roles'

type Props = {
  role: UserRole
  control: Control<AccessFormValues>
  describedBy?: string
}

export function PermissionFields({ role, control, describedBy }: Props) {
  const { field } = useController({ name: 'permissions', control })

  if (role !== 'admin') {
    return (
      <p role='status' className='rounded-md bg-muted p-4 text-sm'>
        {role === 'super_admin' ? 'Full access to all admin features.' : 'Storefront access only.'}
      </p>
    )
  }

  return (
    <div className='flex flex-col gap-4'>
      <p role='status' className='text-sm text-muted-foreground'>
        {field.value.length} selected. Choosing an action also selects View.
        Clear the other actions in a section before removing View.
      </p>
      {permissionGroups.map(group => {
        const requiresView = group.actions.some(action =>
          !action.key.endsWith('.view') && field.value.includes(action.key))

        return (
          <fieldset key={group.module} className='min-w-0 border-t' aria-describedby={describedBy}>
            <legend className='pr-3 text-sm font-medium'>{group.label}</legend>
            {group.description && (
              <p className='py-2 text-xs leading-relaxed text-muted-foreground'>{group.description}</p>
            )}
            <div className='flex flex-wrap gap-x-5'>
              {group.actions.map(({ key, label }) => (
                <label key={key} className='flex min-h-11 cursor-pointer items-center gap-2 text-sm'>
                  <input
                    ref={key === 'dashboard.view' ? field.ref : undefined}
                    name={field.name}
                    type='checkbox'
                    className='size-4 accent-primary focus-visible:outline-2'
                    checked={field.value.includes(key)}
                    disabled={requiresView && key.endsWith('.view')}
                    value={key}
                    onBlur={field.onBlur}
                    onChange={event => field.onChange(changePermission(field.value, key, event.target.checked))}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}
