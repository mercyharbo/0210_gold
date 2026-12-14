import type { UseFormRegister } from 'react-hook-form'
import { permissionGroups } from '@/lib/admin/permissions'
import type { AccessFormValues } from '@/lib/validations/admin-user-roles'
import type { UserRole } from '@/types/admin-user-roles'

export function PermissionFields({ role, register, describedBy }: {
  role: UserRole
  register: UseFormRegister<AccessFormValues>
  describedBy?: string
}) {
  if (role !== 'admin') {
    return (
      <p role='status' className='rounded-md bg-muted p-4 text-sm'>
        {role === 'super_admin' ? 'Full access to all admin features.' : 'Storefront access only.'}
      </p>
    )
  }

  return (
    <div className='flex flex-col divide-y divide-border'>
      {permissionGroups.map((group) => (
        <fieldset key={group.module} className='min-w-0 py-3' aria-describedby={describedBy}>
          <legend className='float-left w-full text-sm font-medium'>{group.label}</legend>
          <div className='clear-both flex flex-wrap gap-x-5'>
            {group.actions.map((action) => (
              <label key={action.key} className='flex min-h-11 cursor-pointer items-center gap-2 text-sm'>
                <input
                  type='checkbox'
                  className='size-4 cursor-pointer accent-primary focus-visible:outline-2'
                  value={action.key}
                  {...register('permissions')}
                />
                {action.label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
