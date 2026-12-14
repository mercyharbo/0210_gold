import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { roleLabels } from '@/lib/admin/permissions'
import type { AdminUser, AdminUserPage } from '@/types/admin-user-roles'
import { AdminRecordPagination, CustomerInitials } from '../customer-review-shared'
import { RoleEditor } from './role-editor'

type Props = {
  data: AdminUserPage
  currentId: string
  busy: boolean
  hasFilters: boolean
  onClearFilters: () => void
  onPageChange: (page: number) => void
}

export function UserRolesTable({ data, currentId, busy, hasFilters, onClearFilters, onPageChange }: Props) {
  if (!data.items.length) {
    const pastEnd = data.total > 0

    return (
      <div role='status' className='flex flex-col items-center gap-3 py-12 text-sm'>
        <p>{pastEnd ? 'This page has no users.' : hasFilters ? 'No users match your filters.' : 'No users yet.'}</p>
        {(pastEnd || hasFilters) && (
          <Button
            variant='outline'
            className='h-11 rounded-md'
            onClick={() => (pastEnd ? onPageChange(1) : onClearFilters())}
          >
            {pastEnd ? 'Go to first page' : 'Clear filters'}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className='flex flex-col gap-4' aria-busy={busy}>
      <Table aria-label='User roles' className='table-fixed @2xl:table-auto'>
        <TableHeader className='bg-muted/60'>
          <TableRow>
            <TableHead scope='col' className='px-3 text-foreground/75'>Name</TableHead>
            <TableHead scope='col' className='hidden text-foreground/75 @2xl:table-cell'>Email</TableHead>
            <TableHead scope='col' className='hidden text-foreground/75 @md:table-cell'>Role</TableHead>
            <TableHead scope='col' className='w-24 px-3 text-right text-foreground/75'>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.items.map((user) => (
            <UserRow key={user.id} user={user} currentId={currentId} />
          ))}
        </TableBody>
      </Table>
      <AdminRecordPagination
        label='User pages'
        page={data.page}
        pageSize={data.page_size}
        total={data.total}
        disabled={busy}
        onPageChange={onPageChange}
      />
    </div>
  )
}

function UserRow({ user, currentId }: { user: AdminUser; currentId: string }) {
  const role = roleLabels[user.role]
  const protectedLabel = user.id === currentId ? 'You' : user.role === 'super_admin' ? 'Full access' : null

  return (
    <TableRow>
      <TableCell className='px-3 whitespace-normal'>
        <div className='flex items-center gap-3'>
          <span aria-hidden='true' className='hidden @md:block'>
            <CustomerInitials name={user.name || user.email} />
          </span>
          <div className='flex min-w-0 flex-col gap-1 wrap-anywhere'>
            <span className='font-medium'>{user.name || 'Unnamed account'}</span>
            <span className='text-xs text-foreground/75 @2xl:hidden'>{user.email}</span>
            <span className='text-xs @md:hidden'>{role}</span>
          </div>
        </div>
      </TableCell>
      <TableCell className='hidden max-w-xs whitespace-normal wrap-anywhere @2xl:table-cell'>
        {user.email}
      </TableCell>
      <TableCell className='hidden @md:table-cell'>{role}</TableCell>
      <TableCell className='px-3 text-right'>
        {protectedLabel ? (
          <span className='text-xs text-foreground/75'>{protectedLabel}</span>
        ) : (
          <RoleEditor user={user} currentId={currentId}>
            <Button variant='ghost' className='h-11 rounded-md' aria-label={`Edit ${user.name || user.email}`}>
              Edit
            </Button>
          </RoleEditor>
        )}
      </TableCell>
    </TableRow>
  )
}
