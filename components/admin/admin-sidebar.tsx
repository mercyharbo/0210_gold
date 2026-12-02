'use client'

import {
  FolderTree,
  Images,
  LayoutDashboard,
  MessageSquare,
  Package,
  Settings,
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
    title: 'Categories',
    href: '/admin/categories',
    icon: FolderTree,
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
    title: 'Settings',
    href: '/admin/settings',
    icon: Settings,
  },
]

export function AdminSidebar() {
  const pathname = usePathname()

  return (
    <Sidebar collapsible='icon' className='border-r border-primary bg-primary font-sans'>
      <SidebarHeader className='flex h-16 items-center justify-between px-6 bg-primary text-primary-foreground group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:justify-center'>
        <Link
          href='/admin'
          className='flex items-center gap-2.5 text-lg font-bold text-primary-foreground group-data-[collapsible=icon]:hidden'
        >
          <span>0210</span> Gold Admin
        </Link>
        <div className='hidden h-9 w-9 items-center justify-center rounded-lg bg-background text-primary group-data-[collapsible=icon]:flex font-bold text-sm shadow-sm shrink-0'>
          G
        </div>
      </SidebarHeader>

      <SidebarContent className='bg-primary py-4 text-primary-foreground no-scrollbar'>
        <SidebarGroup className='group-data-[collapsible=icon]:px-0'>
          <SidebarGroupContent>
            <SidebarMenu className='gap-1.5 px-2 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:items-center'>
              {navItems.map((item) => {
                const isActive =
                  item.href === '/admin'
                    ? pathname === '/admin'
                    : pathname.startsWith(item.href)

                return (
                  <SidebarMenuItem key={item.title} className='group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center'>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                      className={`h-10 px-3 transition-colors group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 ${
                        isActive
                          ? 'bg-background/20 text-primary-foreground hover:bg-background/90 hover:text-foreground'
                          : 'text-primary-foreground hover:bg-background/15 hover:text-primary-foreground'
                      }`}
                    >
                      <Link
                        href={item.href}
                        className='flex items-center justify-start group-data-[collapsible=icon]:justify-center gap-3 w-full'
                      >
                        <item.icon className='size-4 shrink-0' />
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
              className='h-10 px-3 text-primary-foreground hover:bg-background/15 hover:text-primary-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0'
            >
              <Link href='/' className='flex items-center justify-start group-data-[collapsible=icon]:justify-center gap-3 w-full'>
                <Store className='size-4 text-primary-foreground shrink-0' />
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
