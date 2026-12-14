'use client'

import Link from 'next/link'
import { Settings } from 'lucide-react'
import { AccountAvatar, AccountMenuIdentity } from '@/components/auth/account-menu-identity'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SignOutButton } from '@/components/auth/neon/sign-out-button'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { useAdminAccess, useAdminCheck } from '@/hooks/use-admin-endpoint'
import { profileDisplayName } from '@/lib/validations/account-profile'

export function AdminAccountMenu() {
  const { data, error } = useAdminCheck(true)
  const access = useAdminAccess()
  const showSettings = !access.error && canOpenAdminPage(access.data?.data, '/admin/settings')
  const profile = error && [401, 403].includes(error.status) ? undefined : data?.data
  const name = profile ? profileDisplayName(profile).trim() : ''

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          aria-label='Open account menu'
          className='size-11 rounded-full'
        >
          <AccountAvatar name={name} size='lg' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-64'>
        <DropdownMenuLabel className='min-w-0 p-3'>
          <AccountMenuIdentity name={name} email={profile?.email} />
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {showSettings && (
          <DropdownMenuItem asChild>
            <Link href='/admin/settings'>
              <Settings aria-hidden='true' className='size-4' />
              Settings
            </Link>
          </DropdownMenuItem>
        )}
        <SignOutButton asMenuItem />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
