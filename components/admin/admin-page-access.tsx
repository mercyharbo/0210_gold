'use client'

import { usePathname } from 'next/navigation'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { useAdminAccess } from '@/hooks/use-admin-endpoint'
import { canOpenAdminPage } from '@/lib/admin/page-access'

export function AdminPageAccess({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const { data, error, isLoading, mutate } = useAdminAccess()

  if (error) {
    return <ApiFeedback error message={error.message} onRetry={() => void mutate().catch(() => undefined)} />
  }
  if (isLoading && !data?.data) {
    return <p role='status'>Checking access...</p>
  }
  if (!canOpenAdminPage(data?.data, path)) {
    return <ApiFeedback error message='You do not have access to this page.' />
  }

  return <div key={data?.data?.id} className='contents'>{children}</div>
}
