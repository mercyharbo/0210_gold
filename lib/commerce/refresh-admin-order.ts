import type { useSWRConfig } from 'swr'
import type { ApiResponse } from '@/lib/api/types'
import type { AdminOrder } from '@/types/admin-orders'
import { adminOrderSchema } from '@/lib/validations/admin-orders'
import { adminOrderKey, relatedAdminOrderRead } from './admin-order-detail'

export async function refreshAdminOrder(
  { mutate, cache }: Pick<ReturnType<typeof useSWRConfig>, 'mutate' | 'cache'>,
  id: string,
  result: ApiResponse<AdminOrder>,
  related = relatedAdminOrderRead,
) {
  const key = adminOrderKey(id)
  const parsed = adminOrderSchema.safeParse(result.data)
  const valid = parsed.success && parsed.data.id === id
  if (valid) {
    await mutate(key, { ...result, data: parsed.data }, false)
  } else {
    await mutate(key)
  }
  await mutate(related)
  for (const entry of cache.keys()) {
    if ((entry === key || related(entry)) && cache.get(entry)?.error) throw new Error('Refresh failed')
  }
}
