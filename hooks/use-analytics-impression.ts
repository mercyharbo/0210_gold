'use client'

import { useEffect, useRef } from 'react'

import { useStoreAnalytics } from '@/stores/hooks/use-store-analytics'

export function useAnalyticsImpression(onVisible: () => void, identity: string) {
  const element = useRef<HTMLDivElement>(null)
  const callback = useRef(onVisible)
  const { ready } = useStoreAnalytics()

  useEffect(() => {
    callback.current = onVisible
  }, [onVisible])

  useEffect(() => {
    if (!ready || !element.current || typeof IntersectionObserver === 'undefined') {
      return
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        callback.current()
        observer.disconnect()
      }
    })

    observer.observe(element.current)

    return () => observer.disconnect()
  }, [identity, ready])

  return element
}
