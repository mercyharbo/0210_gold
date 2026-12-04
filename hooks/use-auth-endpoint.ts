'use client'

import { useApiRead } from './use-api-read'
import type { AuthCsrf } from '@/types/authentication'

export function useAuthCsrf() {
  return useApiRead<AuthCsrf>('/api/auth/csrf', {
    refreshInterval: 0,
    revalidateOnMount: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  })
}
