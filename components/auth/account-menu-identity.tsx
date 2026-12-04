import { UserRound } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

export function AccountAvatar({ name, size = 'default' }: {
  name: string
  size?: 'default' | 'sm' | 'lg'
}) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => Array.from(part)[0]).join('').toLocaleUpperCase('en-NG')

  return (
    <Avatar size={size} aria-hidden='true'>
      <AvatarFallback className='bg-primary/10 font-medium text-primary'>
        {initials || <UserRound aria-hidden='true' className='size-5' />}
      </AvatarFallback>
    </Avatar>
  )
}

export function AccountMenuIdentity({ name, email }: { name: string; email?: string }) {
  return (
    <div className='flex min-w-0 items-center gap-3'>
      <AccountAvatar name={name} size='lg' />
      <div className='flex min-w-0 flex-col gap-1'>
        <p className='font-medium wrap-anywhere'>{name || 'Account'}</p>
        {email && <p className='text-xs font-normal wrap-anywhere'>{email}</p>}
      </div>
    </div>
  )
}
