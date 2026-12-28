'use client'

import { BrandLogo } from '@/components/brand-logo'
import {
  Boxes,
  FolderTree,
  Images,
  LayoutDashboard,
  Library,
  MessageSquare,
  Package,
  Coins,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

import { useAdminAccess } from '@/hooks/use-admin-endpoint'
import { canOpenAdminPage } from '@/lib/admin/page-access'

const navItems = [
  {
    title: 'Dashboard',
    href: '/admin',
    icon: LayoutDashboard,
  },
  {
    title: 'Products',
    href: '/admin/products',
    icon: Package,
  },
  {
    title: 'Inventory',
    href: '/admin/inventory',
    icon: Boxes,
  },
  {
    title: 'Record sale',
    href: '/admin/inventory/record-sale',
    icon: ReceiptText,
  },
  {
    title: 'Categories',
    href: '/admin/categories',
    icon: FolderTree,
  },
  {
    title: 'Product guides',
    href: '/admin/product-guides',
    icon: Library,
  },
  {
    title: 'Banners',
    href: '/admin/hero-banners',
    icon: Images,
  },
  {
    title: 'Orders',
    href: '/admin/orders',
    icon: ShoppingCart,
  },
  {
    title: 'Customers',
    href: '/admin/customers',
    icon: Users,
  },
  {
    title: 'Reviews',
    href: '/admin/reviews',
    icon: MessageSquare,
  },
  {
    title: 'User roles',
    href: '/admin/user-roles',
    icon: ShieldCheck,
  },
  {
    title: 'Gold pricing',
    href: '/admin/gold-pricing',
    icon: Coins,
  },
  {
    title: 'Settings',
    href: '/admin/settings',
    icon: Settings,
  },
]

export function AdminSidebar() {
  const pathname = usePathname()
  const { data, error } = useAdminAccess()
  const links = navItems.filter(({ href }) => !error && canOpenAdminPage(data?.data, href))

  return (
    <Sidebar collapsible='icon' className='border-r border-primary bg-primary font-sans'>
      <SidebarHeader className='flex h-16 flex-row items-center justify-start bg-primary pr-4 pl-7 text-primary-foreground group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:justify-center'>
        <Link
          href='/admin'
          aria-label='0210 Gold dashboard'
          className='inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-foreground group-data-[collapsible=icon]:hidden'
        >
          <BrandLogo variant='inverse' alt='' className='h-auto w-28' />
        </Link>
        <Link
          href='/admin'
          aria-label='0210 Gold dashboard'
          className='hidden size-9 shrink-0 items-center justify-center rounded-lg bg-background text-sm font-bold text-primary shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground group-data-[collapsible=icon]:flex'
        >
          <BrandLogo variant='stacked' alt='' className='h-7 w-auto' />
        </Link>
      </SidebarHeader>

      <SidebarContent className='bg-primary py-4 text-primary-foreground no-scrollbar'>
        <SidebarGroup className='group-data-[collapsible=icon]:px-0'>
          <SidebarGroupContent>
            <SidebarMenu className='gap-1.5 px-2 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:items-center'>
              {links.map((item) => {
                const isActive =
                  item.href === '/admin' || item.href === '/admin/inventory'
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`)

                return (
                  <SidebarMenuItem key={item.title} className='group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center'>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                      className='h-10 rounded-none border-0 px-3 shadow-none transition-colors
                        data-[active=false]:bg-transparent data-[active=false]:text-primary-foreground
                        data-[active=false]:hover:rounded-md data-[active=false]:hover:bg-background/15
                        data-[active=false]:hover:text-primary-foreground
                        data-[active=true]:rounded-md data-[active=true]:bg-background data-[active=true]:text-foreground
                        focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-foreground
                        data-[active=true]:focus-visible:ring-primary
                        group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0'
                    >
                      <Link
                        href={item.href}
                        aria-label={item.title}
                        aria-current={isActive ? 'page' : undefined}
                        className='flex items-center justify-start group-data-[collapsible=icon]:justify-center gap-3 w-full'
                      >
                        <item.icon aria-hidden='true' className='size-4 shrink-0' />
                        <span className='font-medium group-data-[collapsible=icon]:hidden'>
                          {item.title}
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className='border-t border-primary-foreground/25 bg-primary p-4 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-3 group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center'>
        <SidebarMenu className='group-data-[collapsible=icon]:items-center'>
          <SidebarMenuItem className='group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center'>
            <SidebarMenuButton
              asChild
              tooltip='View Store'
              className='h-10 rounded-none border-0 px-3 shadow-none data-[active=false]:bg-transparent
                data-[active=false]:text-primary-foreground hover:rounded-md
                data-[active=false]:hover:bg-background/15 data-[active=false]:hover:text-primary-foreground
                focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-foreground
                group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0'
            >
              <Link href='/' aria-label='Back to store' className='flex items-center justify-start group-data-[collapsible=icon]:justify-center gap-3 w-full'>
                <Store aria-hidden='true' className='size-4 text-primary-foreground shrink-0' />
                <span className='font-medium group-data-[collapsible=icon]:hidden'>
                  Back to Store
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
