import { AdminPageAccess } from '@/components/admin/admin-page-access'
import { privateRobots } from '@/lib/seo'

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { AdminHeader } from "@/components/admin/admin-header"
import { AdminSidebar } from "@/components/admin/admin-sidebar"


export const metadata = { robots: privateRobots }

export default function RootAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SidebarProvider>
      <AdminSidebar />
      <SidebarInset className="flex flex-col font-sans [&_h1]:font-sans [&_h2]:font-sans">
        <AdminHeader />
        <main className="flex-1 bg-background p-6 md:p-8">
          <AdminPageAccess>{children}</AdminPageAccess>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
