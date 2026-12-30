'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { useAdminAccess } from '@/hooks/use-admin-endpoint'
import { canOpenAdminPage } from '@/lib/admin/page-access'
import { InboxBell } from './notifications/inbox-bell'
import { AdminAccountMenu } from './admin-account-menu'

export function AdminHeader() {
  const segments = usePathname().split('/').filter(Boolean)
  const access = useAdminAccess()
  const canViewInventory = !access.error && canOpenAdminPage(access.data?.data, '/admin/inventory')

  return (
    <header className='sticky top-0 z-40 flex min-h-16 items-center justify-between gap-3 border-b border-primary/30 bg-card px-4 py-3 sm:px-6'>
      <div className='flex min-w-0 items-center gap-3'>
        <SidebarTrigger className='text-primary hover:bg-primary/10 hover:text-primary' />
        <nav aria-label='Breadcrumb' className='hidden min-w-0 flex-wrap items-center gap-2 text-sm sm:flex'>
          {segments.map((segment, index) => {
            const href = `/${segments.slice(0, index + 1).join('/')}`
            const title = segments[index - 1] === 'sales' ? 'Sale details'
              : segment === 'admin' ? 'Dashboard' : segment.replaceAll('-', ' ')
            const current = index === segments.length - 1
            const link = !current && (href !== '/admin/inventory' || canViewInventory)

            return (
              <span key={href} className='flex min-w-0 items-center gap-2 wrap-anywhere'>
                {index > 0 && <span aria-hidden='true'>/</span>}
                {link ? (
                  <Link href={href} className='capitalize hover:text-primary'>{title}</Link>
                ) : (
                  <span aria-current={current ? 'page' : undefined} className='capitalize aria-[current=page]:font-semibold'>
                    {title}
                  </span>
                )}
              </span>
            )
          })}
        </nav>
      </div>
      <div className='flex shrink-0 items-center gap-3'>
        <Button variant='outline' size='sm' asChild className='hidden border-primary/40 text-primary sm:inline-flex'>
          <Link href='/' target='_blank'>View store<ExternalLink className='size-3' /></Link>
        </Button>
        {!access.error && canOpenAdminPage(access.data?.data, '/admin/notifications') && <InboxBell />}
        <AdminAccountMenu />
      </div>
    </header>
  )
}
