import type { UseFormRegister } from 'react-hook-form'

export const roles = ['Admin', 'Super admin', 'Customer'] as const
export type Member = {
  name: string
  email: string
  role: typeof roles[number]
  permissions: string[]
}

const catalogActions = ['View', 'Create', 'Edit', 'Delete']
const permissions = {
  Dashboard: ['View'],
  Products: catalogActions,
  Categories: catalogActions,
  'Hero banners': catalogActions,
  Orders: ['View', 'Manage delivery', 'Reconcile payments'],
  Customers: ['View', 'View order history'],
  Reviews: ['View', 'Approve', 'Reject'],
  'Gold rates': ['View', 'Update'],
  Settings: ['View', 'Update'],
}

export function PermissionFields({ role, register }: {
  role: Member['role']
  register: UseFormRegister<Member>
}) {
  if (role !== 'Admin') {
    return (
      <p role='status' className='rounded-md bg-muted p-4 text-sm'>
        {role === 'Super admin' ? 'Full access to all admin features.' : 'Storefront access only.'}
      </p>
    )
  }

  return (
    <div className='flex flex-col divide-y divide-border'>
      {Object.entries(permissions).map(([module, actions]) => (
        <fieldset key={module} className='min-w-0 py-3'>
          <legend className='float-left w-full text-sm font-medium'>{module}</legend>
          <div className='clear-both flex flex-wrap gap-x-5'>
            {actions.map((action) => (
              <label key={action} className='flex min-h-11 cursor-pointer items-center gap-2 text-sm'>
                <input
                  type='checkbox'
                  className='size-4 cursor-pointer accent-primary focus-visible:outline-2'
                  value={`${module}:${action}`}
                  {...register('permissions')}
                />
                {action}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
