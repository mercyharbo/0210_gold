'use client'

import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AdminPageHeader } from '../admin-page-header'
import { CustomerInitials } from '../customer-review-shared'
import { roles, type Member } from './permission-fields'
import { RoleEditor } from './role-editor'

export function UserRoles() {
  const [members, setMembers] = useState<Member[]>([{
    name: 'Ada Okafor',
    email: 'ada@example.com',
    role: 'Admin',
    permissions: ['Dashboard:View', 'Orders:View', 'Orders:Manage delivery', 'Customers:View'],
  }])
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('All roles')

  const term = search.trim().toLowerCase()
  const results = members.filter((member) =>
    (role === 'All roles' || member.role === role) &&
    [member.name, member.email].some((text) => text.toLowerCase().includes(term)),
  )

  function emailTaken(email: string, current?: Member) {
    return members.some((member) => member !== current && member.email.toLowerCase() === email.toLowerCase())
  }

  function clearFilters() {
    setSearch('')
    setRole('All roles')
  }

  function apply(updated: Member, current?: Member) {
    setMembers((rows) => current ? rows.map((row) => row === current ? updated : row) : [...rows, updated])
    clearFilters()
  }

  return (
    <div className='@container flex min-w-0 flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <AdminPageHeader title='User roles' description='Preview only. Changes reset on reload.' />
        <RoleEditor onApply={apply} emailTaken={emailTaken}>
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
          onChange={(event) => setRole(event.target.value)}
        >
          <option>All roles</option>
          {roles.map((name) => <option key={name}>{name}</option>)}
        </select>
      </div>

      {results.length ? (
        <Table aria-label='User roles' className='table-fixed @2xl:table-auto'>
          <TableHeader className='bg-muted/60'>
            <TableRow>
              <TableHead scope='col' className='px-3 text-foreground/75'>Name</TableHead>
              <TableHead scope='col' className='hidden text-foreground/75 @2xl:table-cell'>Email</TableHead>
              <TableHead scope='col' className='hidden text-foreground/75 @md:table-cell'>Role</TableHead>
              <TableHead scope='col' className='w-20 px-3 text-right text-foreground/75'>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((member) => (
              <TableRow key={member.email}>
                <TableCell className='px-3 whitespace-normal'>
                  <div className='flex items-center gap-3'>
                    <span aria-hidden='true' className='hidden @md:block'>
                      <CustomerInitials name={member.name} />
                    </span>
                    <div className='flex min-w-0 flex-col gap-1 wrap-anywhere'>
                      <span className='font-medium'>{member.name}</span>
                      <span className='text-xs text-foreground/75 @2xl:hidden'>{member.email}</span>
                      <span className='text-xs @md:hidden'>{member.role}</span>
                    </div>
                  </div>
                </TableCell>
                <TableCell className='hidden max-w-xs whitespace-normal wrap-anywhere @2xl:table-cell'>
                  {member.email}
                </TableCell>
                <TableCell className='hidden @md:table-cell'>{member.role}</TableCell>
                <TableCell className='px-3 text-right'>
                  <RoleEditor
                    member={member}
                    emailTaken={(email) => emailTaken(email, member)}
                    onApply={(updated) => apply(updated, member)}
                  >
                    <Button variant='ghost' className='h-11 rounded-md' aria-label={`Edit ${member.name}`}>
                      Edit
                    </Button>
                  </RoleEditor>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div role='status' className='flex flex-col items-center gap-3 py-12 text-sm'>
          <p>No users match your filters.</p>
          <Button variant='outline' className='h-11 rounded-md' onClick={clearFilters}>Clear filters</Button>
        </div>
      )}
    </div>
  )
}
