import { useAdminAccess } from '@/hooks/use-admin-endpoint'

export function useReviewPermissions() {
  const { data, error } = useAdminAccess()
  const access = error ? undefined : data?.data
  const owner = access?.role === 'super_admin'
  const canView = owner || Boolean(access && access.role !== 'customer' && access.permissions.includes('reviews.view'))
  const approve = owner || Boolean(canView && access?.permissions.includes('reviews.approve'))
  const reject = owner || Boolean(canView && access?.permissions.includes('reviews.reject'))

  return { canView, approve, reject, canModerate: approve || reject }
}
