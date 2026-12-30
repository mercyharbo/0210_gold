'use client'

import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { AdminFilterSheet } from '@/components/admin/admin-filter-sheet'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAdminAccess, useAdminUsers } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { filterRoles, roleLabels } from '@/lib/admin/permissions'
import { adminUsersQuery } from '@/lib/admin/user-roles-query'
import { useStoreAdminUserRoles } from '@/stores/hooks/use-admin-user-roles'
import { AdminPageHeader } from '../admin-page-header'
import { RoleEditor } from './role-editor'
import { UserRolesLoading } from './user-roles-loading'
import { UserRolesTable } from './user-roles-table'

export function UserRoles() {
  const { search, role, page, setSearch, setRole, setPage } = useStoreAdminUserRoles()
  const debouncedSearch = useDebouncedValue(search)

  const access = useAdminAccess()
  const currentAccess = access.data?.data
  const isSuperAdmin = !access.error && currentAccess?.role === 'super_admin'
  const pending = search.trim() !== debouncedSearch.trim()
  const users = useAdminUsers(isSuperAdmin && !pending ? adminUsersQuery({ search: debouncedSearch, role, page }) : null)
  const denied = [access.error, users.error].find((error) => error?.status === 401 || error?.status === 403)
  const directory = denied || pending ? undefined : users.data?.data
  const busy = users.isValidating || pending

  function retry() {
    void Promise.allSettled([access.mutate(), users.mutate()])
  }

  if (access.isLoading && !currentAccess) {
    return <UserRolesLoading />
  }

  if (!currentAccess || !isSuperAdmin || denied) {
    const message = denied?.message ?? access.error?.message ?? 'Only a super admin can manage user roles.'
    return (
      <div className='@container flex min-w-0 flex-col gap-6 print:hidden'>
        <AdminPageHeader title='User roles' />
        <ApiFeedback error message={message} onRetry={access.error && !denied ? retry : undefined} />
      </div>
    )
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6 print:hidden'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <AdminPageHeader title='User roles' description='Grant admin access to existing accounts.' />
        <RoleEditor currentId={currentAccess.id}>
          <Button className='h-10 rounded-md'>
            <Plus aria-hidden='true' /> Add admin
          </Button>
        </RoleEditor>
      </div>

      <AdminFilterSheet
        title='Filter users'
        search={search}
        onSearch={setSearch}
        searchLabel='Search by name or email'
        placeholder='Search by name or email'
        searchMaxLength={200}
        activeCount={Number(role !== 'all')}
        onReset={() => setRole('all')}
      >
        <div className='flex flex-col gap-2'>
          <Label htmlFor='user-role'>Role</Label>
          <Select
            value={role}
            onValueChange={value => {
              const match = filterRoles.find(name => name === value)
              if (match || value === 'all') {
                setRole(match ?? 'all')
              }
            }}
          >
            <SelectTrigger id='user-role' size='md' className='h-10 w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>All roles</SelectItem>
              {filterRoles.map(name => (
                <SelectItem key={name} value={name}>{roleLabels[name]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </AdminFilterSheet>

      {users.error && directory && <p className='text-sm'>These users may be out of date.</p>}
      {users.error && <ApiFeedback error message={users.error.message} onRetry={retry} />}
      {!directory && !users.error && <UserRolesLoading table />}
      {directory && (
        <UserRolesTable
          data={directory}
          currentId={currentAccess.id}
          busy={busy}
          hasFilters={Boolean(debouncedSearch.trim()) || role !== 'all'}
          onPageChange={setPage}
        />
      )}
    </div>
  )
}
