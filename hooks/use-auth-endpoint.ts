'use client'

import { useApiRead } from './use-api-read'
import type { AuthCsrf } from '@/types/authentication'

export const authCsrfKey = '/api/auth/csrf'

export function useAuthCsrf() {
  return useApiRead<AuthCsrf>(authCsrfKey, {
    refreshInterval: 0,
    revalidateOnMount: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  })
}
