'use client'

import { useEffect, useState } from 'react'
import type { ApiError } from '@/lib/api/client'

export function remainingSeconds(error: ApiError | null, now: number) {
  if (!error?.retryAt || !error.retryAfterSeconds) return 0

  const remaining = Math.ceil((error.retryAt - now) / 1000)
  return Math.max(0, Math.min(error.retryAfterSeconds, remaining))
}

export function useRetrySeconds(error: ApiError | null) {
  const [now, setNow] = useState(0)
  const deadline = error?.retryAt

  useEffect(() => {
    if (!deadline) return

    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= deadline) {
        window.clearInterval(timer)
      }
    }, 1000)

    return () => window.clearInterval(timer)
  }, [deadline])

  return remainingSeconds(error, now)
}
