'use client'

import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Input } from '@/components/ui/input'
import { useAdminAccess, useAdminUsers } from '@/hooks/use-admin-endpoint'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { filterRoles, roleLabels } from '@/lib/admin/permissions'
import { adminUsersQuery } from '@/lib/admin/user-roles-query'
import { useStoreAdminUserRoles } from '@/stores/hooks/use-admin-user-roles'
import type { RoleFilter } from '@/types/admin-user-roles'
import { AdminPageHeader } from '../admin-page-header'
import { RoleEditor } from './role-editor'
import { UserRolesLoading } from './user-roles-loading'
import { UserRolesTable } from './user-roles-table'

export function UserRoles() {
  const { search, role, page, setSearch, setRole, setPage, reset } = useStoreAdminUserRoles()
  const debouncedSearch = useDebouncedValue(search)

  const access = useAdminAccess()
  const currentAccess = access.data?.data
  const isSuperAdmin = !access.error && currentAccess?.role === 'super_admin'
  const users = useAdminUsers(isSuperAdmin ? adminUsersQuery({ search: debouncedSearch, role, page }) : null)
  const denied = [access.error, users.error].find((error) => error?.status === 401 || error?.status === 403)
  const directory = denied ? undefined : users.data?.data
  const busy = users.isValidating || search.trim() !== debouncedSearch.trim()

  function retry() {
    void Promise.allSettled([access.mutate(), users.mutate()])
  }

  if (access.isLoading && !currentAccess) {
    return <UserRolesLoading />
  }

  if (!currentAccess || !isSuperAdmin || denied) {
    const message = denied?.message ?? access.error?.message ?? 'Only a super admin can manage user roles.'
    return (
      <div className='@container flex min-w-0 flex-col gap-6'>
        <AdminPageHeader title='User roles' />
        <ApiFeedback error message={message} onRetry={access.error && !denied ? retry : undefined} />
      </div>
    )
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <AdminPageHeader title='User roles' description='Grant admin access to existing accounts.' />
        <RoleEditor currentId={currentAccess.id}>
          <Button className='h-11 rounded-md'>
            <Plus aria-hidden='true' /> Add admin
          </Button>
        </RoleEditor>
      </div>

      <div className='flex flex-col gap-3 @md:flex-row @md:justify-between'>
        <label className='relative w-full @md:max-w-sm'>
          <span className='sr-only'>Search by name or email</span>
          <Search aria-hidden='true' className='absolute top-3.5 left-3 size-4' />
          <Input
            type='search'
            placeholder='Search by name or email'
            className='h-11 rounded-md pl-10'
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          aria-label='Filter by role'
          className='h-11 rounded-md border border-input bg-background px-3 text-sm @md:min-w-40'
          value={role}
          onChange={(event) => setRole(event.target.value as RoleFilter)}
        >
          <option value='all'>All roles</option>
          {filterRoles.map((name) => <option key={name} value={name}>{roleLabels[name]}</option>)}
        </select>
      </div>

      {users.error && directory && (
        <ApiFeedback error message='The latest update failed. Showing the last loaded users.' onRetry={retry} />
      )}
      {users.error && !directory && <ApiFeedback error message={users.error.message} onRetry={retry} />}
      {!directory && !users.error && <UserRolesLoading table />}
      {directory && (
        <UserRolesTable
          data={directory}
          currentId={currentAccess.id}
          busy={busy}
          hasFilters={Boolean(debouncedSearch.trim()) || role !== 'all'}
          onClearFilters={reset}
          onPageChange={setPage}
        />
      )}
    </div>
  )
}
