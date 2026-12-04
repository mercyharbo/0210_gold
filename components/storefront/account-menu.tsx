'use client'

import Link from '@/components/storefront/navigation-link'
import { UserRound } from 'lucide-react'
import { usePathname } from 'next/navigation'

import { SignOutButton } from '@/components/auth/neon/sign-out-button'
import { AccountMenuIdentity } from '@/components/auth/account-menu-identity'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAccountProfile } from '@/hooks/use-account-endpoint'
import { profileDisplayName } from '@/lib/validations/account-profile'

import { NavLabel } from './nav-label'

export function StorefrontAccountMenu() {
  const pathname = usePathname()
  const { data, error, isLoading } = useAccountProfile()

  const profile = error && [401, 403].includes(error.status) ? undefined : data?.data

  if (!profile) {
    const guest = error?.status === 401

    return (
      <Link
        className='group inline-flex items-center gap-3 whitespace-nowrap
              text-base font-medium leading-none transition-colors duration-200 hover:text-foreground motion-reduce:transition-none
              [&>span]:hidden lg:[&>span]:inline-flex'
        href={guest ? '/login' : '/profile'}
        aria-label={guest ? 'Sign in' : 'Account'}
      >
        <UserRound className='size-[18px] stroke-[1.5] lg:hidden' />
        <NavLabel>{guest ? 'Sign in' : 'Account'}</NavLabel>

        {isLoading && <span className='sr-only'>Checking your account</span>}
      </Link>
    )
  }

  const name = profileDisplayName(profile)

  return (
    <DropdownMenu key={pathname}>
      <DropdownMenuTrigger
        className='group inline-flex items-center gap-3 whitespace-nowrap
              rounded-sm text-base font-medium leading-none transition-colors duration-200 hover:text-foreground motion-reduce:transition-none
              focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary'
        aria-label={`Account for ${name}`}
      >
        <UserRound aria-hidden='true' className='size-5 lg:hidden' />
        <span className='hidden lg:inline-flex'>
          <NavLabel>{profile.first_name || profile.name.split(' ')[0] || 'Account'}</NavLabel>
        </span>
      </DropdownMenuTrigger>

      <DropdownMenuContent align='end' className='w-64'>
        <DropdownMenuLabel className='min-w-0 p-3'>
          <AccountMenuIdentity name={name} email={profile.email} />
        </DropdownMenuLabel>

        <DropdownMenuItem asChild onSelect={(event) => event.preventDefault()}>
          <Link href='/profile'>Profile</Link>
        </DropdownMenuItem>

        <div className='p-2'>
          <SignOutButton />
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
